namespace PokeHop.Mobile;

/// <summary>A file outside the app, reached through the system (Storage Access Framework on Android).</summary>
/// <param name="Folder">Folder it was found in, to show.</param>
public sealed record DeviceFile(string Uri, string Name, string Folder, long Size, DateTimeOffset? Modified);

/// <summary>What the platform provides: the file pickers and the folders the user gave access to.</summary>
public interface IDevice
{
    /// <summary>Empty if the user cancels.</summary>
    Task<IReadOnlyList<DeviceFile>> PickFilesAsync(bool multiple);
    /// <summary>Asks for a folder and keeps the access after a restart. Null if the user cancels.</summary>
    Task<string?> PickFolderAsync(bool write);
    string FolderName(string uri);
    bool HasAccess(string uri);
    void ReleaseFolder(string uri);
    /// <summary>Files of the folder and its subfolders.</summary>
    IEnumerable<DeviceFile> ListFiles(string folderUri);
    byte[] Read(string uri);
    /// <summary>
    /// Asks where to save a copy of <paramref name="path"/>, writes it to a new file and reads it back.
    /// False if the user cancels. An existing file is never replaced.
    /// </summary>
    Task<bool> ExportAsync(string path, string name);
    /// <summary>Copies files to a new subfolder of a linked folder, and reads them back.</summary>
    void CopyToNewFolder(string folderUri, string name, IReadOnlyList<string> paths);
    void ShowKeyboard();
}
