using System.Text.Json;
using System.Text.RegularExpressions;
using Gen3ToBw.Cli;
using Gen3ToBw.Core;
using PKHeX.Core;
using PokeHop.Mobile;

namespace Gen3ToBw.Tests;

/// <summary>The Android app's commands, called as the interface calls them. Synthetic saves only.</summary>
public sealed class MobileTests : IDisposable
{
    private readonly Workspace _ws = new();
    private readonly AppDirs _dirs;
    private readonly FakeDevice _device = new();
    private readonly Bridge _bridge;

    public MobileTests()
    {
        _dirs = new AppDirs(Path.Combine(_ws.Root, "app"), Path.Combine(_ws.Root, "cache"));
        _bridge = App.Create("1.0", _dirs, _device, new HttpClient());
    }

    public void Dispose() => _ws.Dispose();

    /// <summary>Folders in memory: "folder/file" → content.</summary>
    private sealed class FakeDevice : IDevice
    {
        public Dictionary<string, byte[]> Files { get; } = [];
        public Queue<string?> Folders { get; } = new();
        public HashSet<string> Lost { get; } = [];
        public List<string> Picked { get; } = [];
        public DateTimeOffset Modified { get; set; } = DateTimeOffset.UnixEpoch;
        public int Reads { get; private set; }

        private DeviceFile Describe(string uri) => new(uri, uri.Split('/')[^1], uri.Split('/')[0], Files[uri].Length, Modified);
        public Task<IReadOnlyList<DeviceFile>> PickFilesAsync(bool multiple) => Task.FromResult<IReadOnlyList<DeviceFile>>(Picked.Select(Describe).ToList());
        public Task<string?> PickFolderAsync(bool write) => Task.FromResult(Folders.Dequeue());
        public string FolderName(string uri) => uri;
        public bool HasAccess(string uri) => !Lost.Contains(uri);
        public void ReleaseFolder(string uri) => Lost.Add(uri);
        public IEnumerable<DeviceFile> ListFiles(string folderUri) => Files.Keys.Where(k => k.StartsWith(folderUri + "/")).Select(Describe).ToList();
        public byte[] Read(string uri) { Reads++; return Files[uri]; }
        public Task<bool> ExportAsync(string path, string name) => Task.FromResult(true);
        public void ShowKeyboard() { }
        public void CopyToNewFolder(string folderUri, string name, IReadOnlyList<string> paths)
        {
            foreach (var p in paths)
                Files.Add($"{folderUri}/{name}/{Path.GetFileName(p)}", File.ReadAllBytes(p));
        }
    }

    private async Task<JsonElement> Raw(string command, object args)
        => JsonDocument.Parse(await _bridge.HandleAsync(JsonSerializer.Serialize(new { id = 1, command, args }, Report.Json))).RootElement;

    private async Task<JsonElement> Call(string command, object args)
    {
        var r = await Raw(command, args);
        Assert.False(r.TryGetProperty("error", out var e), $"{command}: {e}");
        return r.GetProperty("result");
    }

    private static byte[] Emerald(params Species[] species)
    {
        var sav = Fixtures.NewEmerald();
        for (int i = 0; i < species.Length; i++)
            sav.SetBoxSlotAtIndex(Fixtures.LegalMon(sav, species[i]), 0, i);
        return sav.Write().ToArray();
    }

    private async Task<string> Pick(string name, byte[] data)
    {
        _device.Files[name] = data;
        _device.Picked.Clear();
        _device.Picked.Add(name);
        return (await Call("pick_files", new { multiple = false }))[0].GetString()!;
    }

    private static object Input(string gen3, string bw) => new
    {
        saves = new { gen3 = new[] { gen3 }, bw, games = Array.Empty<object>() },
        only = (string[]?)null, startBox = 2, keepBoxNames = false, fixes = new { },
    };

    [Fact]
    public async Task Transfer_writes_the_same_save_as_the_command_line_tool()
    {
        byte[] emerald = Emerald(Species.Zigzagoon, Species.Wurmple, Species.Taillow), black = Fixtures.NewBlack().Write().ToArray();
        var gen3 = await Pick("emu/Emerald.srm", emerald);
        var bw = await Pick("emu/Black.sav", black);
        var output = (await Call("default_output_path", new { bw })).GetString()!;
        var doc = await Call("apply", new { input = Input(gen3, bw), output, lang = "en" });
        Assert.True(doc.GetProperty("apply").GetProperty("verified").GetBoolean());
        Assert.Equal(3, doc.GetProperty("apply").GetProperty("written").GetInt32());

        var old = Console.Out;
        Console.SetOut(TextWriter.Null);
        try
        {
            Assert.Equal(0, Program.Main(["apply", "--gen3", gen3, "--bw", bw, "--output", _ws.OutputPath, "--out", _ws.OutDir, "--backups", _ws.BackupsDir, "--json", "--yes"]));
        }
        finally
        {
            Console.SetOut(old);
        }
        Assert.Equal(File.ReadAllBytes(_ws.OutputPath), File.ReadAllBytes(output));

        // The originals and their copies are untouched, the journal now refuses the same Pokémon.
        Assert.Equal(emerald, _device.Files["emu/Emerald.srm"]);
        Assert.Equal(emerald, File.ReadAllBytes(gen3));
        Assert.Equal(black, File.ReadAllBytes(bw));
        Assert.Equal(3, (await Call("journal_info", new { })).GetProperty("count").GetInt32());
        var again = await Call("plan", new { input = Input(gen3, bw), lang = "en" });
        Assert.Equal(0, again.GetProperty("summary").GetProperty("transferred").GetInt32());
        // Never over an existing file, never outside out/.
        Assert.Equal("already_exists", (await Raw("apply", new { input = Input(gen3, bw), output, lang = "en" })).GetProperty("error").GetProperty("key").GetString());
        Assert.Equal("security", (await Raw("apply", new { input = Input(gen3, bw), output = bw, lang = "en" })).GetProperty("error").GetProperty("kind").GetString());
    }

    [Fact]
    public async Task A_command_does_not_depend_on_the_previous_ones()
    {
        var gen3 = await Pick("emu/Emerald.sav", Emerald(Species.Zigzagoon, Species.Wurmple));
        var bw = await Pick("emu/Black.sav", Fixtures.NewBlack().Write().ToArray());
        async Task<string> Plan() => Regex.Replace((await Call("plan", new { input = Input(gen3, bw), lang = "en" })).GetRawText(), "\"(generatedAt|backupDir)\": \"[^\"]*\"", "");
        var first = await Plan();

        // Leaves another trainer and other legality settings behind.
        RecentTrainerCache.SetRecentTrainer(new SAV7USUM { OT = "Other", Language = 1 });
        ParseSettings.InitFromSaveFileData(new SAV2(LanguageID.English, GameVersion.C));
        await Call("save_info", new { save = gen3, lang = "ja" });

        Assert.Equal(first, await Plan());
    }

    [Fact]
    public async Task Only_files_of_the_app_are_read()
    {
        var outside = Path.Combine(_ws.Root, "outside.sav");
        File.WriteAllBytes(outside, Emerald());
        foreach (var path in new[] { outside, Path.Combine(_dirs.Root, "..", "outside.sav") })
            Assert.Equal("security", (await Raw("save_info", new { save = path, lang = "en" })).GetProperty("error").GetProperty("kind").GetString());
    }

    [Fact]
    public async Task Scan_finds_the_saves_of_every_linked_folder()
    {
        _device.Files["gba/Emerald.srm"] = [.. Emerald(Species.Zigzagoon), .. new byte[0x2000]]; // RetroArch, VBA core
        _device.Files["other/Emerald.sav"] = Emerald(Species.Wurmple, Species.Taillow);
        _device.Files["other/Black.sav"] = Fixtures.NewBlack().Write().ToArray();
        _device.Files["other/zelda.srm"] = new byte[0x8000];
        _device.Files["other/photo.jpg"] = new byte[0x20000];
        _device.Folders.Enqueue("gba");
        _device.Folders.Enqueue("other");
        _device.Folders.Enqueue(null); // cancelled
        Assert.True((await Call("link_folder", new { })).GetBoolean());
        Assert.True((await Call("link_folder", new { })).GetBoolean());
        Assert.False((await Call("link_folder", new { })).GetBoolean());

        var saves = (await Call("scan_saves", new { lang = "en" })).GetProperty("saves").EnumerateArray().ToList();
        Assert.Equal(["Black", "Emerald (gba)", "Emerald (other)"], saves.Select(s => s.GetProperty("save").GetProperty("id").GetString()!).Order());
        Assert.Equal(1, saves.Single(s => s.GetProperty("folder").GetString() == "gba").GetProperty("save").GetProperty("pokemonCount").GetInt32());

        // Nothing changed: nothing is read again. Changed: read again.
        int reads = _device.Reads;
        await Call("scan_saves", new { lang = "en" });
        Assert.Equal(reads, _device.Reads);
        _device.Modified = _device.Modified.AddMinutes(1);
        await Call("scan_saves", new { lang = "en" });
        Assert.True(_device.Reads > reads);

        // Access lost: the folder stays listed, to link it again.
        _device.Lost.Add("gba");
        var scan = await Call("scan_saves", new { lang = "en" });
        Assert.False(scan.GetProperty("folders")[0].GetProperty("available").GetBoolean());
        Assert.Equal(2, scan.GetProperty("saves").GetArrayLength());
    }

    [Fact]
    public async Task Copies_and_journal_survive_a_new_installation()
    {
        var gen3 = await Pick("emu/Emerald.sav", Emerald(Species.Zigzagoon));
        var bw = await Pick("emu/Black.sav", Fixtures.NewBlack().Write().ToArray());
        _device.Folders.Enqueue("copies");
        await Call("link_copies_folder", new { });
        var output = (await Call("default_output_path", new { bw })).GetString()!;
        var doc = await Call("apply", new { input = Input(gen3, bw), output, lang = "en" });
        Assert.True((await Call("keep_copies", new { path = output, backupDir = doc.GetProperty("backupDir").GetString() })).GetBoolean());
        Assert.Equal([Path.GetFileName(output), "Black.sav", "Emerald.sav", "journal.json"],
            _device.Files.Keys.Where(k => k.StartsWith("copies/")).Select(k => k.Split('/')[^1]).OrderBy(n => n, StringComparer.Ordinal));

        var fresh = App.Create("1.0", new AppDirs(Path.Combine(_ws.Root, "app2"), Path.Combine(_ws.Root, "cache2")), _device, new HttpClient());
        _device.Folders.Enqueue("copies");
        await fresh.HandleAsync("""{ "id": 1, "command": "link_copies_folder", "args": {} }""");
        Assert.Contains("\"count\": 1", await fresh.HandleAsync("""{ "id": 2, "command": "journal_info", "args": {} }"""));
    }
}
