namespace PokeHop.Mobile;

/// <summary>The app's private folders. The engine only ever works on files in here.</summary>
public sealed class AppDirs(string root, string cache)
{
    public string Root { get; } = Path.GetFullPath(root);
    /// <summary>Written saves and reports.</summary>
    public string Out => Path.Combine(Root, "out");
    public string Backups => Path.Combine(Root, "backups");
    /// <summary>Copies of the saves picked on the device.</summary>
    public string Imports => Path.Combine(Root, "imports");
    /// <summary>Saves downloaded from the 3DS.</summary>
    public string Console => Path.Combine(Root, "3ds");
    public string Journal => Path.Combine(Root, "journal.json");
    public string Settings => Path.Combine(Root, "folders.json");
    public string Cache { get; } = Path.GetFullPath(cache);

    /// <summary>Checks that a path given by the front end is an existing file of the app.</summary>
    public string InputFile(string path, string? inside = null)
    {
        var full = Path.GetFullPath(path);
        if (!full.StartsWith((inside ?? Root) + Path.DirectorySeparatorChar, StringComparison.Ordinal))
            throw new AppException("security", $"Not a file of the app: {path}");
        if (!File.Exists(full))
            throw new AppException("error", $"Not found: {path}", "not_found", new Dictionary<string, string> { ["path"] = Path.GetFileName(path) });
        return full;
    }

    /// <summary>Path of a new file. Nothing is ever overwritten.</summary>
    public static string NewFile(string dir, string name)
    {
        Directory.CreateDirectory(dir);
        var path = Path.Combine(dir, name);
        if (File.Exists(path))
            throw AlreadyExists(name);
        return path;
    }

    public static AppException AlreadyExists(string name)
        => new("io", $"{name} already exists.", "already_exists", new Dictionary<string, string> { ["path"] = name });

    public static string Stamp() => DateTime.Now.ToString("yyyyMMdd-HHmmss", System.Globalization.CultureInfo.InvariantCulture);
}
