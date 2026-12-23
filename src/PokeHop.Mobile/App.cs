using System.Text.Json;
using Gen3ToBw.Core;

namespace PokeHop.Mobile;

/// <summary>Every command of the interface (app/src/api.ts), linked to the engine, the device and the 3DS.</summary>
public static class App
{
    public static Bridge Create(string version, AppDirs dirs, IDevice device, HttpClient http)
    {
        var bridge = new Bridge(version);
        var engine = new EngineCommands(dirs);
        var library = new SaveLibrary(dirs, device);
        var console = new ConsoleLink(dirs);
        var sprites = new Sprites(dirs, http);

        // Engine: one at a time.
        bridge.Register("load_saves", a => engine.List(Arg<SavesInput>(a, "saves"), Text(a, "lang"), Flag(a, "keepReport")));
        bridge.Register("plan", a => engine.Plan(Arg<TransferInput>(a, "input"), Text(a, "lang"), Flag(a, "keepReport")));
        bridge.Register("apply", a => engine.Apply(Arg<TransferInput>(a, "input"), Text(a, "output"), Text(a, "lang")));
        bridge.Register("check_vc", a => engine.CheckVc(Text(a, "save"), Text(a, "lang")));
        bridge.Register("save_info", a => engine.Info(Text(a, "save"), Text(a, "lang")));
        bridge.Register("plan_sm", a => engine.Sm(Text(a, "save"), Text(a, "target"), Text(a, "lang"), write: false));
        bridge.Register("apply_sm", a => engine.Sm(Text(a, "save"), Text(a, "target"), Text(a, "lang"), write: true));
        bridge.Register("default_output_path", a => engine.DefaultOutput(Text(a, "bw")));
        bridge.Register("read_report", _ => engine.ReadReport());
        bridge.Register("journal_info", _ => engine.JournalInfo());
        bridge.Register("clear_journal", _ => engine.ClearJournal());
        bridge.Register("scan_saves", a => library.Scan(Text(a, "lang")));
        bridge.Register("keep_copies", a => library.KeepCopies(Text(a, "path"), OptionalText(a, "backupDir")));

        // Device: the user can take their time, nothing else waits.
        bridge.RegisterAsync("pick_files", async a => await library.PickAsync(Flag(a, "multiple")));
        bridge.RegisterAsync("link_folder", async _ => await library.LinkFolderAsync());
        bridge.RegisterAsync("unlink_folder", a => { library.UnlinkFolder(Text(a, "uri")); return Done; });
        bridge.RegisterAsync("copies_folder", _ => Task.FromResult<object?>(library.CopiesFolder()));
        bridge.RegisterAsync("link_copies_folder", async _ => await library.LinkCopiesFolderAsync(engine));
        bridge.RegisterAsync("unlink_copies_folder", _ => { library.UnlinkCopiesFolder(); return Done; });
        bridge.RegisterAsync("export_save", async a => await Export(device, dirs.InputFile(Text(a, "path"))));
        bridge.RegisterAsync("export_report", async a => await device.ExportAsync(dirs.InputFile(Path.Combine(dirs.Out, "report.md")), Path.GetFileName(Text(a, "dest"))));
        bridge.RegisterAsync("show_keyboard", _ => { device.ShowKeyboard(); return Done; });
        bridge.RegisterAsync("sprite", async a => await sprites.GetAsync(Arg<int>(a, "species"), Flag(a, "shiny"), Flag(a, "animated")));

        // 3DS
        void Console(string name, Func<JsonElement, object?> run) => bridge.RegisterAsync(name, a => Task.FromResult(run(a)));
        Console("console_list", a => console.List(Text(a, "address")));
        Console("console_list_vc", a => console.ListVc(Text(a, "address")));
        Console("console_list_gen7", a => console.ListGen7(Text(a, "address")));
        Console("console_download", a => console.Download(Origin(a)));
        Console("console_download_vc", a => console.DownloadVc(Origin(a)));
        Console("console_download_gen7", a => console.DownloadGen7(Origin(a)));
        Console("console_upload", a => console.Upload(Origin(a), dirs.InputFile(Text(a, "path"), dirs.Out)));
        Console("console_upload_vc", a => console.UploadVc(Origin(a), dirs.InputFile(Text(a, "path")), Text(a, "game"), Text(a, "language")));
        Console("console_upload_gen7", a => console.UploadGen7(Origin(a), dirs.InputFile(Text(a, "path"), dirs.Out), Text(a, "game")));
        return bridge;
    }

    private static readonly Task<object?> Done = Task.FromResult<object?>(null);

    private static Task<bool> Export(IDevice device, string path) => device.ExportAsync(path, Path.GetFileName(path));

    private static ConsoleOrigin Origin(JsonElement a) => Arg<ConsoleOrigin>(a, "origin");

    private static T Arg<T>(JsonElement args, string name)
        => args.GetProperty(name).Deserialize<T>(Report.Json) ?? throw new AppException("usage", $"Missing argument: {name}");

    private static string Text(JsonElement args, string name) => Arg<string>(args, name);

    private static string? OptionalText(JsonElement args, string name)
        => args.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static bool Flag(JsonElement args, string name) => args.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.True;
}
