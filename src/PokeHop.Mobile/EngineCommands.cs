using System.Text.Json;
using Gen3ToBw.Core;
using PKHeX.Core;

namespace PokeHop.Mobile;

// Inputs sent by the front end, same shape as on desktop (app/src/bindings).
public sealed record GameOverride(string Path, string Game);
public sealed record SavesInput(List<string> Gen3, string? Bw, List<GameOverride> Games);
public sealed record MonFixInput(bool ForgetHms, ushort? Replacement, bool RemoveMail);
public sealed record TransferInput(SavesInput Saves, List<string>? Only, int StartBox, bool KeepBoxNames, Dictionary<string, MonFixInput> Fixes);
public sealed record JournalInfo(string Path, int Count);

/// <summary>
/// The engine, called directly: the same steps as the command line tool (backup, plan, write, read back,
/// journal, report), which the desktop app runs as a separate process.
/// </summary>
public sealed class EngineCommands(AppDirs dirs)
{
    // PKHeX.Core keeps the last trainer and some legality settings between calls. On desktop, each call is a new
    // process: here they go back to their initial values, so that a transfer never depends on the previous one.
    private static readonly ITrainerInfo InitialTrainer = new SimpleTrainerInfo(RecentTrainerCache.Version)
    {
        OT = RecentTrainerCache.OriginalTrainerName,
        Gender = RecentTrainerCache.OriginalTrainerGender,
        Language = RecentTrainerCache.Language,
    };

    public static void Begin(string lang)
    {
        if (!Texts.Languages.Contains(lang))
            throw new AppException("usage", $"Unknown language: {lang}", "unknown_language", new Dictionary<string, string> { ["lang"] = lang });
        PkhexSetup.Language = lang;
        ParseSettings.ClearActiveTrainer();
        ParseSettings.AllowEraCartGB = false; // PKHeX.Core's initial value
        RecentTrainerCache.SetRecentTrainer(InitialTrainer);
        PkhexSetup.ApplyStrict();
    }

    public ReportDocument List(SavesInput saves, string lang, bool keepReport)
    {
        Begin(lang);
        var options = Options(saves, needsBw: false);
        var backup = Backup.CopyInputs(dirs.Backups, Inputs(options));
        return Report.Write(Engine.List(options) with { BackupDir = backup }, ReportDir(keepReport));
    }

    public ReportDocument Plan(TransferInput input, string lang, bool keepReport)
    {
        Begin(lang);
        var options = Options(input);
        var backup = Backup.CopyInputs(dirs.Backups, Inputs(options));
        return Report.Write(Report.FromPlan("plan", Engine.Plan(options), backup, null), ReportDir(keepReport));
    }

    /// <summary>Writes a new save in <c>out/</c>; the journal only gets the Pokémon of a verified write.</summary>
    public ReportDocument Apply(TransferInput input, string output, string lang)
    {
        Begin(lang);
        var options = Options(input);
        var path = OutputFile(output);
        var backup = Backup.CopyInputs(dirs.Backups, Inputs(options));
        var plan = Engine.Plan(options);
        if (!plan.CanApply)
            return Report.Write(Report.FromPlan("plan", plan, backup, null), dirs.Out);
        var result = Applier.Apply(plan, path);
        if (result.Verified)
            Journal.Append(dirs.Journal, Journal.FromApply(plan, result));
        return Report.Write(Report.FromPlan("apply", plan, backup, result), dirs.Out);
    }

    public VcReportDocument CheckVc(string save, string lang)
    {
        Begin(lang);
        var path = dirs.InputFile(save);
        var backup = Backup.CopyInputs(dirs.Backups, [path]);
        return VirtualConsole.Check(path) with { BackupDir = backup };
    }

    public SaveInfoDocument Info(string save, string lang)
    {
        Begin(lang);
        return new SaveInfoDocument { Save = SaveLoader.LoadAny(dirs.InputFile(save)).Summary };
    }

    /// <summary>Advanced transfer. Without <paramref name="write"/>: simulation, only the backup is written.</summary>
    public SmReportDocument Sm(string save, string target, string lang, bool write)
    {
        Begin(lang);
        string from = dirs.InputFile(save), to = dirs.InputFile(target);
        if (from == to)
            throw new AppException("usage", "The same file is given twice.", "same_save_twice");
        var backup = Backup.CopyInputs(dirs.Backups, [from, to]);
        var plan = Hop.Plan(from, to, Journal.Index(Journal.Load(dirs.Journal)));
        var doc = plan.Doc with { BackupDir = backup };
        if (!write || !plan.CanApply)
            return doc;
        var result = SunMoon.Apply(plan, OutputFile(DefaultOutput(to)));
        if (result.Verified)
            Journal.Append(dirs.Journal, SunMoon.JournalEntries(plan, result));
        return doc with { Mode = "sm-apply", Apply = result };
    }

    /// <summary>New file in <c>out/</c>, named after the save it completes.</summary>
    public string DefaultOutput(string save)
        => Path.Combine(dirs.Out, $"{Path.GetFileNameWithoutExtension(save)}-pokehop-{AppDirs.Stamp()}.sav");

    public string ReadReport()
    {
        var path = Path.Combine(dirs.Out, "report.md");
        return File.Exists(path) ? File.ReadAllText(path) : throw new AppException("error", "No report yet.", "no_report_yet");
    }

    public JournalInfo JournalInfo() => new(dirs.Journal, Journal.Load(dirs.Journal).Count);

    /// <summary>The journal is renamed, never deleted.</summary>
    public JournalInfo ClearJournal()
    {
        if (File.Exists(dirs.Journal))
            File.Move(dirs.Journal, AppDirs.NewFile(dirs.Root, $"journal-{AppDirs.Stamp()}.json"));
        return new JournalInfo(dirs.Journal, 0);
    }

    /// <summary>
    /// Starts from an older journal (reinstalled app), only if there is none yet. False if nothing was restored.
    /// </summary>
    public bool RestoreJournal(byte[] json)
    {
        if (File.Exists(dirs.Journal))
            return false;
        List<JournalEntry>? entries;
        try
        {
            entries = JsonSerializer.Deserialize<List<JournalEntry>>(json, Report.Json);
        }
        catch (JsonException)
        {
            return false;
        }
        if (entries is not { Count: > 0 })
            return false;
        Journal.Append(dirs.Journal, entries);
        return true;
    }

    // While a finished transfer is on screen, reading the texts again in another language keeps its report.
    private string ReportDir(bool keep) => keep ? Path.Combine(dirs.Cache, "out") : dirs.Out;

    private static IEnumerable<string> Inputs(EngineOptions o) => o.BwPath is null ? o.Gen3Paths : o.Gen3Paths.Append(o.BwPath);

    private string OutputFile(string output)
    {
        var path = Path.GetFullPath(output);
        if (Path.GetDirectoryName(path) != dirs.Out || Path.GetExtension(path) != ".sav")
            throw new AppException("security", "The save is written in the app's own folder.");
        return AppDirs.NewFile(dirs.Out, Path.GetFileName(path));
    }

    private EngineOptions Options(TransferInput input) => Options(input.Saves, needsBw: true) with
    {
        Only = input.Only?.Select(SlotRef.NormalizeId).ToHashSet(StringComparer.OrdinalIgnoreCase),
        StartBox = input.StartBox,
        // Box 1 in use: its contents move, unchanged, to an empty box.
        FreeBox1 = input.StartBox == 1,
        KeepBoxNames = input.KeepBoxNames,
        AlreadyTransferred = Journal.Index(Journal.Load(dirs.Journal)),
        Fixes = input.Fixes.ToDictionary(
            f => SlotRef.NormalizeId(f.Key),
            f => new MonFix { ForgetHms = f.Value.ForgetHms, Replacement = f.Value.Replacement, RemoveMail = f.Value.RemoveMail },
            StringComparer.OrdinalIgnoreCase),
    };

    private EngineOptions Options(SavesInput saves, bool needsBw)
    {
        if (saves.Gen3.Count == 0)
            throw new AppException("usage", "Add at least one Gen 3 save.", "no_gen3_save");
        if (saves.Bw is null && needsBw)
            throw new AppException("usage", "Add the Black/White save.", "no_bw_save");
        return new EngineOptions
        {
            Gen3Paths = saves.Gen3.Select(p => dirs.InputFile(p)).Distinct().ToList(),
            BwPath = saves.Bw is null ? null : dirs.InputFile(saves.Bw),
            GameOverrides = saves.Games.ToDictionary(g => Path.GetFileName(g.Path), g => g.Game, StringComparer.OrdinalIgnoreCase),
        };
    }
}
