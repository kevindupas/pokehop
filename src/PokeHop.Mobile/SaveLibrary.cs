using System.Text.Json;
using Gen3ToBw.Core;

namespace PokeHop.Mobile;

/// <summary>A linked folder. <paramref name="Available"/>: false once Android took the access back.</summary>
public sealed record LinkedFolder(string Uri, string Name, bool Available);
/// <summary>A save found in a linked folder: its copy in the app, and its card.</summary>
public sealed record FoundSave(string Path, string File, string Folder, DateTimeOffset? Modified, SaveSummary Save);
public sealed record ScanResult(IReadOnlyList<LinkedFolder> Folders, IReadOnlyList<FoundSave> Saves);

/// <summary>
/// The user's saves on the device. The originals are only read: the engine gets a copy, in the app's own folder.
/// </summary>
public sealed class SaveLibrary(AppDirs dirs, IDevice device)
{
    private sealed record Stored(List<string> Folders, string? Copies);

    private static readonly HashSet<string> Extensions = new(StringComparer.OrdinalIgnoreCase) { ".sav", ".srm", ".dsv", ".sa1", ".fla", ".dat" };
    private const long MinSize = 0x8000, MaxSize = 0x100000;

    // Card of each file already read, so that a new scan only opens what changed.
    private readonly Dictionary<(string Uri, long Size, DateTimeOffset? Modified, string Lang), FoundSave?> known = [];

    private Stored Load()
        => File.Exists(dirs.Settings)
            ? JsonSerializer.Deserialize<Stored>(File.ReadAllText(dirs.Settings), Report.Json) ?? new([], null)
            : new([], null);

    private void Save(Stored s)
    {
        Directory.CreateDirectory(dirs.Root);
        var tmp = dirs.Settings + ".tmp";
        File.WriteAllText(tmp, JsonSerializer.Serialize(s, Report.Json));
        File.Move(tmp, dirs.Settings, overwrite: true);
    }

    private LinkedFolder Describe(string uri) => new(uri, device.FolderName(uri), device.HasAccess(uri));

    public async Task<bool> LinkFolderAsync()
    {
        if (await device.PickFolderAsync(write: false) is not { } uri)
            return false;
        var s = Load();
        if (!s.Folders.Contains(uri))
            Save(s with { Folders = [.. s.Folders, uri] });
        return true;
    }

    public void UnlinkFolder(string uri)
    {
        var s = Load();
        Save(s with { Folders = s.Folders.Where(f => f != uri).ToList() });
        if (s.Copies != uri)
            device.ReleaseFolder(uri);
    }

    /// <summary>Every Pokémon save of the linked folders, newest first.</summary>
    public ScanResult Scan(string lang)
    {
        EngineCommands.Begin(lang);
        var folders = Load().Folders.Select(Describe).ToList();
        var files = folders.Where(f => f.Available).SelectMany(f => device.ListFiles(f.Uri))
            .Where(f => IsCandidate(f.Name, f.Size)).DistinctBy(f => f.Uri).ToList();
        // Same file name in two folders: the engine names a save after its file, so the folder is added.
        var twice = files.GroupBy(f => Path.GetFileNameWithoutExtension(f.Name), StringComparer.OrdinalIgnoreCase)
            .Where(g => g.Count() > 1).Select(g => g.Key).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var saves = new List<FoundSave>();
        foreach (var f in files)
        {
            var key = (f.Uri, f.Size, f.Modified, lang);
            // Without a date, a change can't be seen: read again.
            if (f.Modified is null || !known.TryGetValue(key, out var found) || (found is not null && !File.Exists(found.Path)))
                known[key] = found = Read(f, twice.Contains(Path.GetFileNameWithoutExtension(f.Name)));
            if (found is not null)
                saves.Add(found);
        }
        return new ScanResult(folders, saves.OrderByDescending(s => s.Modified).ToList());
    }

    private FoundSave? Read(DeviceFile f, bool addFolder)
    {
        try
        {
            var stem = Path.GetFileNameWithoutExtension(f.Name);
            var path = Import(device.Read(f.Uri), addFolder ? $"{stem} ({f.Folder})" : stem);
            return new FoundSave(path, f.Name, f.Folder, f.Modified, SaveLoader.LoadAny(path).Summary);
        }
        catch (Exception e) when (e is SaveLoadException or IOException or UnauthorizedAccessException)
        {
            return null; // another game's save, or a damaged file: picking it by hand tells why
        }
    }

    /// <summary>Picks files by hand: any name is accepted, the engine then tells what is wrong.</summary>
    public async Task<IReadOnlyList<string>> PickAsync(bool multiple)
    {
        var paths = new List<string>();
        foreach (var f in await device.PickFilesAsync(multiple))
        {
            if (f.Size > MaxSize)
                throw new AppException("error", $"{f.Name}: this file is too big to be a save.", "save_too_big",
                    new Dictionary<string, string> { ["save"] = "source", ["path"] = f.Name });
            paths.Add(Import(device.Read(f.Uri), Path.GetFileNameWithoutExtension(f.Name)));
        }
        return paths;
    }

    /// <summary>
    /// Copies a save into the app, always as <c>.sav</c>. One folder per content: a save that changed is a new file.
    /// The name is kept, because PKHeX.Core reads the game and the language of a Gen 3 save from it.
    /// </summary>
    internal string Import(byte[] data, string stem)
    {
        data = WithoutEeprom(data);
        foreach (var c in Path.GetInvalidFileNameChars().Append(':'))
            stem = stem.Replace(c, '_');
        var dir = Path.Combine(dirs.Imports, Hashing.Sha256(data)[..16]);
        var path = Path.Combine(dir, stem + ".sav");
        if (File.Exists(path) && File.ReadAllBytes(path).AsSpan().SequenceEqual(data))
            return path;
        Directory.CreateDirectory(dir);
        File.WriteAllBytes(path, data);
        return path;
    }

    internal static bool IsCandidate(string name, long size)
        => size is >= MinSize and <= MaxSize && (Extensions.Contains(Path.GetExtension(name)) || name == "main");

    /// <summary>
    /// RetroArch's VBA and gpSP cores write the 128 KB of the cartridge, then 8 KB for another kind of cartridge.
    /// </summary>
    internal static byte[] WithoutEeprom(byte[] data) => data.Length == 0x22000 ? data[..0x20000] : data;

    // ---- Optional folder for copies of what the app writes ----

    public LinkedFolder? CopiesFolder() => Load().Copies is { } uri ? Describe(uri) : null;

    /// <summary>Picks the folder. A journal copied there earlier is taken back if the app has none.</summary>
    public async Task<LinkedFolder?> LinkCopiesFolderAsync(EngineCommands engine)
    {
        if (await device.PickFolderAsync(write: true) is not { } uri)
            return CopiesFolder();
        Save(Load() with { Copies = uri });
        foreach (var f in device.ListFiles(uri).Where(f => f.Name.StartsWith("journal", StringComparison.Ordinal) && f.Name.EndsWith(".json", StringComparison.Ordinal))
                     .OrderByDescending(f => f.Modified))
            if (engine.RestoreJournal(device.Read(f.Uri)))
                break;
        return Describe(uri);
    }

    public void UnlinkCopiesFolder()
    {
        var s = Load();
        Save(s with { Copies = null });
        if (s.Copies is { } uri && !s.Folders.Contains(uri))
            device.ReleaseFolder(uri);
    }

    /// <summary>
    /// After a write: copies the new save, the saves it was made from and the journal to a new subfolder.
    /// False if no folder is set.
    /// </summary>
    public bool KeepCopies(string output, string? backupDir)
    {
        if (Load().Copies is not { } uri)
            return false;
        var files = new List<string> { dirs.InputFile(output, dirs.Out) };
        if (backupDir is not null && Path.GetDirectoryName(Path.GetFullPath(backupDir)) == dirs.Backups)
            files.AddRange(Directory.GetFiles(backupDir));
        if (File.Exists(dirs.Journal))
            files.Add(dirs.Journal);
        device.CopyToNewFolder(uri, "pokehop-" + AppDirs.Stamp(), files);
        return true;
    }
}
