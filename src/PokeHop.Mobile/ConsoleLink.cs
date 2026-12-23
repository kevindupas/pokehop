using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Text.Json.Serialization;
using Gen3ToBw.Core;

namespace PokeHop.Mobile;

public sealed record ConsoleBackup(string Name, string File, long Size);
public sealed record ConsoleGame(string Folder, string Code, string Game,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Language, IReadOnlyList<ConsoleBackup> Backups);
public sealed record ConsoleOrigin(string Address, string Folder, string Backup, string File);
public sealed record ConsoleDownload(string Path, string Sha256, ConsoleOrigin Origin);
public sealed record ConsoleUpload(string Backup, string RemotePath, string Sha256);

/// <summary>
/// Saves on the 3DS, through ftpd (FTP) and Checkpoint's backups. Port of app/src-tauri/src/console.rs: keep both in step.
/// Reading lists and downloads backups. Sending always creates a <b>new</b> backup folder
/// (<c>pokehop-YYYYMMDD-HHMMSS</c>), reads it back and compares (SHA-256). Nothing is overwritten or deleted.
/// </summary>
public sealed class ConsoleLink(AppDirs dirs)
{
    internal const string SavesDir = "/3ds/Checkpoint/saves";
    internal const int BwSize = 0x80000;
    private const int DefaultPort = 5000;
    private const string VcSave = "sav.dat";
    private const string Gen7Save = "main";

    /// <summary>Gen 1/2 Virtual Console titles: unique id (title id <c>00040000_00XXXX00</c>), game, language.</summary>
    internal static readonly (int Id, string Game, string Lang)[] VcTitles =
    [
        (0x170C, "RD", "ja"), (0x170D, "GN", "ja"), (0x170E, "BU", "ja"), (0x170F, "YW", "ja"),
        (0x1710, "RD", "en"), (0x1711, "BU", "en"), (0x1712, "YW", "en"),
        (0x1713, "RD", "de"), (0x1714, "BU", "de"), (0x1715, "YW", "de"),
        (0x1716, "RD", "fr"), (0x1717, "BU", "fr"), (0x1718, "YW", "fr"),
        (0x1719, "RD", "es"), (0x171A, "BU", "es"), (0x171B, "YW", "es"),
        (0x171C, "RD", "it"), (0x171D, "BU", "it"), (0x171E, "YW", "it"),
        (0x1723, "GD", "ja"), (0x1724, "SI", "ja"), (0x1725, "C", "ja"),
        (0x1726, "GD", "en"), (0x1727, "SI", "en"), (0x1728, "C", "en"),
        (0x1729, "GD", "de"), (0x172A, "SI", "de"), (0x172B, "C", "de"),
        (0x172C, "GD", "fr"), (0x172D, "SI", "fr"), (0x172E, "C", "fr"),
        (0x172F, "GD", "es"), (0x1730, "SI", "es"), (0x1731, "C", "es"),
        (0x1732, "GD", "it"), (0x1733, "SI", "it"), (0x1734, "C", "it"),
        (0x1735, "GD", "ko"), (0x1736, "SI", "ko"),
    ];

    /// <summary>Sun, Moon, Ultra Sun and Ultra Moon: unique id, game, size of the save file <c>main</c>.</summary>
    private static readonly (int Id, string Game, int Size)[] Gen7Titles =
        [(0x1648, "SN", 0x6BE00), (0x1649, "MN", 0x6BE00), (0x1B50, "US", 0x6CC00), (0x1B51, "UM", 0x6CC00)];

    // ---- Which game is it ----

    internal static string? BwGame(string folder) => folder.Length < 4 ? null : folder[..3] switch
    {
        "IRB" => "B",
        "IRA" => "W",
        "IRE" => "B2",
        "IRD" => "W2",
        _ => null,
    };

    /// <summary>Unique id of a Checkpoint 3DS folder, <c>0x01648 Pokémon Sun</c>.</summary>
    private static int? UniqueId(string folder)
        => folder.Length > 7 && folder.StartsWith("0x", StringComparison.Ordinal) && folder[7] == ' '
            && int.TryParse(folder.AsSpan(2, 5), NumberStyles.AllowHexSpecifier, CultureInfo.InvariantCulture, out int id) ? id : null;

    internal static (string Game, string Lang)? VcGame(string folder)
        => UniqueId(folder) is { } id && VcTitles.FirstOrDefault(t => t.Id == id) is { Id: not 0 } t ? (t.Game, t.Lang) : null;

    internal static (string Game, int Size)? Gen7Game(string folder)
        => UniqueId(folder) is { } id && Gen7Titles.FirstOrDefault(t => t.Id == id) is { Id: not 0 } t ? (t.Game, t.Size) : null;

    /// <summary>
    /// Red, Green and Blue share one save format, so do Gold and Silver; Yellow and Crystal only go into themselves.
    /// Japanese saves only go into Japanese games, the others only into the others. Korean games are refused.
    /// </summary>
    internal static bool VcCompatible(string titleGame, string titleLang, string saveGame, string saveLang)
    {
        static int Group(string g) => g switch { "RD" or "GN" or "BU" => 1, "YW" => 2, "GD" or "SI" => 3, "C" => 4, _ => 0 };
        return titleLang != "ko" && (titleLang == "ja") == (saveLang == "ja") && Group(titleGame) != 0 && Group(titleGame) == Group(saveGame);
    }

    /// <summary>
    /// Size of a Game Boy save without what an emulator or the Virtual Console adds at the end (clock data, up to
    /// 0x30 bytes): 32 KB, or 64 KB for Japanese Gold/Silver/Crystal. Null: not a Game Boy save.
    /// </summary>
    internal static int? GbMainSize(int length)
    {
        int main = length & ~0x3F, extra = length - main;
        return main is 0x8000 or 0x10000 && extra is 0 or 0x07 or (>= 0x0C and <= 0x30) ? main : null;
    }

    // ---- Errors ----

    private static AppException Error(string kind, string key, string message, params (string Key, object Value)[] args)
        => new(kind, message, key, args.ToDictionary(a => a.Key, a => a.Value.ToString() ?? ""));

    private static AppException NotVc(string folder) => Error("security", "not_vc_game", $"{folder} is not a Gen 1/2 Virtual Console game.", ("folder", folder));
    private static AppException NotGen7(string folder) => Error("security", "not_gen7_game", $"{folder} is not Sun, Moon, Ultra Sun or Ultra Moon.", ("folder", folder));
    private static AppException VcSize(int size) => Error("security", "vc_save_size", $"This file is {size} bytes: a Game Boy save is 32 KB (64 KB for Japanese Gold, Silver and Crystal).", ("size", size));
    private static AppException Gen7Size(int size) => Error("security", "gen7_save_size", $"This file is {size} bytes: it is not the save of this game.", ("size", size));

    internal static void CheckName(string name)
    {
        if (name.Length == 0 || name.Contains('/') || name.Contains("..") || name.Any(char.IsControl))
            throw Error("security", "name_refused", $"Name refused: {name}", ("name", name));
    }

    private static void CheckNames(ConsoleOrigin o)
    {
        CheckName(o.Folder);
        CheckName(o.Backup);
        CheckName(o.File);
    }

    // ---- Connection ----

    /// <summary><c>host</c> or <c>host:port</c> (ftpd's own port by default). Only machines of the local network.</summary>
    internal static IPEndPoint Resolve(string address)
    {
        var a = address.Trim();
        if (a.Length == 0)
            throw Error("usage", "console_address_empty", "The 3DS address is empty.");
        int port = DefaultPort, colon = a.LastIndexOf(':');
        if (colon > 0 && a.IndexOf(':') == colon && ushort.TryParse(a.AsSpan(colon + 1), out ushort p))
            (a, port) = (a[..colon], p);
        IPAddress[] found;
        try
        {
            found = IPAddress.TryParse(a, out var ip) ? [ip] : Dns.GetHostAddresses(a);
        }
        catch (SocketException)
        {
            found = [];
        }
        var host = found.FirstOrDefault(x => x.AddressFamily == AddressFamily.InterNetwork) ?? found.FirstOrDefault()
            ?? throw Error("network", "console_address_not_found", $"Address not found: {a}. Check that ftpd is running on the 3DS and that both are on the same Wi-Fi.", ("address", a));
        if (!IsLocal(host))
            throw Error("security", "console_not_local", $"{host} is not on the local network.", ("address", host));
        return new IPEndPoint(host, port);
    }

    /// <summary>FTP is not encrypted: a save never leaves the local network.</summary>
    internal static bool IsLocal(IPAddress ip)
    {
        if (ip.IsIPv4MappedToIPv6)
            ip = ip.MapToIPv4();
        if (IPAddress.IsLoopback(ip) || ip.IsIPv6LinkLocal || ip.IsIPv6UniqueLocal)
            return true;
        return ip.AddressFamily == AddressFamily.InterNetwork && ip.GetAddressBytes() is
            [10, ..] or [172, >= 16 and <= 31, ..] or [192, 168, ..] or [169, 254, ..];
    }

    private static T With<T>(string address, Func<FtpClient, T> run)
    {
        var endpoint = Resolve(address);
        FtpClient ftp;
        try
        {
            ftp = new FtpClient(endpoint, TimeSpan.FromSeconds(5));
        }
        catch (Exception e) when (e is IOException or SocketException)
        {
            throw Error("network", "console_no_answer", $"No answer from the 3DS ({endpoint}): start ftpd and check the Wi-Fi. ({e.Message})", ("address", endpoint), ("detail", e.Message));
        }
        using (ftp)
        {
            try
            {
                return run(ftp);
            }
            catch (Exception e) when (e is IOException or SocketException)
            {
                throw Error("network", "console_error", $"3DS: {e.Message}", ("detail", e.Message));
            }
        }
    }

    // ---- Reading ----

    public IReadOnlyList<ConsoleGame> List(string address)
        => ListGames(address, f => BwGame(f) is { } g ? (f[..4], g, null) : null, f => f.EndsWith(".sav", StringComparison.OrdinalIgnoreCase));

    public IReadOnlyList<ConsoleGame> ListVc(string address)
        => ListGames(address, f => VcGame(f) is { } g ? (f[..7], g.Game, g.Lang) : null, f => f.Equals(VcSave, StringComparison.OrdinalIgnoreCase));

    public IReadOnlyList<ConsoleGame> ListGen7(string address)
        => ListGames(address, f => Gen7Game(f) is { } g ? (f[..7], g.Game, null) : null, f => f == Gen7Save);

    private static IReadOnlyList<ConsoleGame> ListGames(string address, Func<string, (string Code, string Game, string? Lang)?> game, Func<string, bool> isSave)
        => With(address, ftp =>
        {
            List<FtpEntry> folders;
            try
            {
                folders = ftp.List(SavesDir);
            }
            catch (FtpException)
            {
                throw Error("network", "checkpoint_not_found", $"Folder {SavesDir} not found on the 3DS: is Checkpoint installed?", ("folder", SavesDir));
            }
            var games = new List<ConsoleGame>();
            foreach (var folder in folders.Where(f => f.IsDirectory))
            {
                if (game(folder.Name) is not { } g)
                    continue;
                var backups = new List<ConsoleBackup>();
                foreach (var b in ftp.List($"{SavesDir}/{folder.Name}").Where(b => b.IsDirectory))
                    if (ftp.List($"{SavesDir}/{folder.Name}/{b.Name}").FirstOrDefault(f => !f.IsDirectory && isSave(f.Name)) is { } save)
                        backups.Add(new ConsoleBackup(b.Name, save.Name, save.Size));
                games.Add(new ConsoleGame(folder.Name, g.Code, g.Game, g.Lang, backups.OrderByDescending(b => b.Name, StringComparer.Ordinal).ToList()));
            }
            return games;
        });

    /// <summary>Two identical reads, also over Wi-Fi.</summary>
    private static byte[] ReadTwice(FtpClient ftp, string path)
    {
        var data = ftp.Download(path);
        if (!data.AsSpan().SequenceEqual(ftp.Download(path)))
            throw Error("security", "reads_differ", $"Two reads of {path} differ: check the Wi-Fi and try again.", ("path", path));
        return data;
    }

    private ConsoleDownload Download(ConsoleOrigin o, string code, Action<int> checkSize)
    {
        CheckNames(o);
        var data = With(o.Address, ftp => ReadTwice(ftp, $"{SavesDir}/{o.Folder}/{o.Backup}/{o.File}"));
        checkSize(data.Length);
        var path = AppDirs.NewFile(dirs.Console, $"{AppDirs.Stamp()} {code} {o.Backup}.sav");
        File.WriteAllBytes(path, data);
        return new ConsoleDownload(path, Hashing.Sha256(data), o);
    }

    public ConsoleDownload Download(ConsoleOrigin o) => Download(o, o.Folder[..Math.Min(4, o.Folder.Length)], size =>
    {
        if (size != BwSize)
            throw Error("error", "downloaded_save_size", $"This save is {size} bytes: a Black/White save is 512 KB.", ("size", size));
    });

    public ConsoleDownload DownloadVc(ConsoleOrigin o)
    {
        if (VcGame(o.Folder) is null)
            throw NotVc(o.Folder);
        return Download(o, o.Folder[..7], size => _ = GbMainSize(size) ?? throw VcSize(size));
    }

    public ConsoleDownload DownloadGen7(ConsoleOrigin o)
    {
        var (game, expected) = Gen7Game(o.Folder) ?? throw NotGen7(o.Folder);
        return Download(o, $"{o.Folder[..7]} {game}", size =>
        {
            if (size != expected)
                throw Gen7Size(size);
        });
    }

    // ---- Sending ----

    /// <summary>Puts a Black/White save alone in a new backup folder.</summary>
    public ConsoleUpload Upload(ConsoleOrigin o, string local, string? stamp = null)
    {
        CheckName(o.Folder);
        CheckName(o.File);
        var data = File.ReadAllBytes(local);
        if (data.Length != BwSize)
            throw Error("security", "uploaded_save_size", $"This file is {data.Length} bytes: a Black/White save is 512 KB. Nothing is sent.", ("size", data.Length));
        return With(o.Address, ftp => Send(ftp, o, [(o.File, data)], stamp));
    }

    /// <summary>
    /// Copies one of the game's backups to a new folder, its save replaced: the save's own data, then the end of the
    /// file the Virtual Console knows. <paramref name="saveGame"/>, <paramref name="saveLang"/>: what Poké Transporter sees.
    /// </summary>
    public ConsoleUpload UploadVc(ConsoleOrigin o, string local, string saveGame, string saveLang, string? stamp = null)
    {
        CheckNames(o);
        var (game, lang) = VcGame(o.Folder) ?? throw NotVc(o.Folder);
        if (!VcCompatible(game, lang, saveGame, saveLang))
            throw Error("security", "vc_game_mismatch", $"This save ({saveGame}) does not go into this game ({game}). Nothing is sent.", ("game", game), ("save", saveGame));
        var data = File.ReadAllBytes(local);
        _ = GbMainSize(data.Length) ?? throw VcSize(data.Length);
        return Clone(o, old => VcMerge(data, old), stamp);
    }

    internal static byte[] VcMerge(byte[] local, byte[] remote)
    {
        int main = GbMainSize(local.Length) ?? throw VcSize(local.Length);
        if (GbMainSize(remote.Length) != main)
            throw VcSize(local.Length);
        return [.. local[..main], .. remote[main..]];
    }

    /// <summary>Same for a Sun/Moon/Ultra save written by the app. <paramref name="saveGame"/> must be the game of the folder.</summary>
    public ConsoleUpload UploadGen7(ConsoleOrigin o, string local, string saveGame, string? stamp = null)
    {
        CheckNames(o);
        var (game, size) = Gen7Game(o.Folder) ?? throw NotGen7(o.Folder);
        if (game != saveGame || o.File != Gen7Save)
            throw Error("security", "gen7_game_mismatch", $"This save ({saveGame}) does not go into this game ({game}). Nothing is sent.", ("game", game), ("save", saveGame));
        var data = File.ReadAllBytes(local);
        if (data.Length != size)
            throw Gen7Size(data.Length);
        return Clone(o, old => old.Length == size ? data : throw Gen7Size(old.Length), stamp);
    }

    private static ConsoleUpload Clone(ConsoleOrigin o, Func<byte[], byte[]> replace, string? stamp) => With(o.Address, ftp =>
    {
        var source = $"{SavesDir}/{o.Folder}/{o.Backup}";
        var files = ftp.List(source);
        if (files.Any(f => f.IsDirectory) || files.All(f => f.Name != o.File))
            throw Error("security", "vc_backup_unexpected", $"The backup {o.Backup} is not a plain save backup. Nothing is sent.", ("backup", o.Backup));
        var copies = new List<(string, byte[])>();
        foreach (var f in files)
        {
            CheckName(f.Name);
            var data = ReadTwice(ftp, $"{source}/{f.Name}");
            copies.Add((f.Name, f.Name == o.File ? replace(data) : data));
        }
        return Send(ftp, o, copies, stamp);
    });

    /// <summary>Writes the files to a new backup folder, then reads each one back.</summary>
    private static ConsoleUpload Send(FtpClient ftp, ConsoleOrigin o, List<(string Name, byte[] Data)> files, string? stamp)
    {
        var backup = "pokehop-" + (stamp ?? AppDirs.Stamp());
        var game = $"{SavesDir}/{o.Folder}";
        if (ftp.List(game).Any(f => f.Name == backup))
            throw Error("security", "console_folder_exists", $"The folder {backup} already exists on the 3DS: nothing is overwritten.", ("backup", backup));
        var dir = $"{game}/{backup}";
        ftp.CreateDirectory(dir);
        foreach (var (name, data) in files)
            ftp.Upload($"{dir}/{name}", data);
        foreach (var (name, data) in files)
        {
            string sent = Hashing.Sha256(data), read = Hashing.Sha256(ftp.Download($"{dir}/{name}"));
            if (sent != read)
                throw Error("security", "read_back_mismatch", $"The save read back from the 3DS differs from the one sent. Don't use the backup {backup} in Checkpoint.",
                    ("read", read), ("sent", sent), ("backup", backup));
        }
        return new ConsoleUpload(backup, $"{dir}/{o.File}", Hashing.Sha256(files.First(f => f.Name == o.File).Data));
    }
}
