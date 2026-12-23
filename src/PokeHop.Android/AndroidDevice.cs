using Android.App;
using Android.Content;
using Android.Provider;
using PokeHop.Mobile;
using Uri = Android.Net.Uri;

namespace PokeHop.Droid;

/// <summary>Files outside the app, through the Storage Access Framework: only what the user picked is reachable.</summary>
internal sealed class AndroidDevice(MainActivity activity) : IDevice
{
    private const string Folder = DocumentsContract.Document.MimeTypeDir;
    private const int MaxDepth = 5, MaxEntries = 5000;

    private static readonly string[] Columns =
    [
        DocumentsContract.Document.ColumnDocumentId, DocumentsContract.Document.ColumnDisplayName,
        DocumentsContract.Document.ColumnMimeType, DocumentsContract.Document.ColumnSize,
        DocumentsContract.Document.ColumnLastModified,
    ];

    private readonly Lock gate = new();
    private int lastRequest = 100;
    private (int Code, TaskCompletionSource<Intent?> Result)? waiting;

    private ContentResolver Resolver => activity.ContentResolver!;

    // ---- System pickers ----

    private Task<Intent?> Ask(Intent intent)
    {
        var result = new TaskCompletionSource<Intent?>(TaskCreationOptions.RunContinuationsAsynchronously);
        int code;
        lock (gate)
        {
            waiting?.Result.TrySetResult(null);
            code = ++lastRequest;
            waiting = (code, result);
        }
        activity.RunOnUiThread(() =>
        {
            try
            {
                activity.StartActivityForResult(intent, code);
            }
            catch (ActivityNotFoundException e)
            {
                result.TrySetException(new IOException(e.Message));
            }
        });
        return result.Task;
    }

    public void OnResult(int code, Intent? data)
    {
        lock (gate)
        {
            if (waiting is { } w && w.Code == code)
            {
                waiting = null;
                w.Result.TrySetResult(data);
            }
        }
    }

    public async Task<IReadOnlyList<DeviceFile>> PickFilesAsync(bool multiple)
    {
        // Saves have no type of their own: every file is offered.
        var intent = new Intent(Intent.ActionOpenDocument).AddCategory(Intent.CategoryOpenable)!.SetType("*/*")!
            .PutExtra(Intent.ExtraAllowMultiple, multiple)!;
        if (await Ask(intent) is not { } data)
            return [];
        var uris = new List<Uri>();
        if (data.ClipData is { } clip)
            for (int i = 0; i < clip.ItemCount; i++)
                if (clip.GetItemAt(i)?.Uri is { } u)
                    uris.Add(u);
        if (uris.Count == 0 && data.Data is { } one)
            uris.Add(one);
        return uris.Select(Describe).ToList();
    }

    private DeviceFile Describe(Uri uri)
    {
        using var c = Resolver.Query(uri, [IOpenableColumns.DisplayName, IOpenableColumns.Size], null, null, null);
        if (c is null || !c.MoveToFirst())
            throw new IOException($"Can't read {uri.LastPathSegment}");
        return new DeviceFile(uri.ToString()!, c.GetString(0) ?? "save", "", c.IsNull(1) ? 0 : c.GetLong(1), null);
    }

    public async Task<string?> PickFolderAsync(bool write)
    {
        var access = write ? ActivityFlags.GrantReadUriPermission | ActivityFlags.GrantWriteUriPermission : ActivityFlags.GrantReadUriPermission;
        var data = await Ask(new Intent(Intent.ActionOpenDocumentTree).AddFlags(access | ActivityFlags.GrantPersistableUriPermission)!);
        if (data?.Data is not { } uri)
            return null;
        Resolver.TakePersistableUriPermission(uri, access);
        return uri.ToString();
    }

    // ---- Linked folders ----

    /// <summary>"primary:RetroArch/saves" → "RetroArch/saves".</summary>
    public string FolderName(string uri)
    {
        var id = DocumentsContract.GetTreeDocumentId(Uri.Parse(uri)) ?? uri;
        var path = id[(id.IndexOf(':') + 1)..];
        return path.Length > 0 ? path : id;
    }

    public bool HasAccess(string uri)
    {
        if (!Resolver.PersistedUriPermissions.Any(p => p.IsReadPermission && p.Uri?.ToString() == uri))
            return false;
        try
        {
            // The permission stays when the folder is deleted or the card removed.
            var tree = Uri.Parse(uri)!;
            using var c = Resolver.Query(DocumentsContract.BuildDocumentUriUsingTree(tree, DocumentsContract.GetTreeDocumentId(tree))!, Columns, null, null, null);
            return c is not null && c.MoveToFirst();
        }
        catch (Exception e) when (e is Java.Lang.Exception or IOException)
        {
            return false;
        }
    }

    public void ReleaseFolder(string uri)
    {
        foreach (var p in Resolver.PersistedUriPermissions.Where(p => p.Uri?.ToString() == uri))
            Resolver.ReleasePersistableUriPermission(p.Uri!,
                (p.IsReadPermission ? ActivityFlags.GrantReadUriPermission : 0) | (p.IsWritePermission ? ActivityFlags.GrantWriteUriPermission : 0));
    }

    public IEnumerable<DeviceFile> ListFiles(string folderUri)
    {
        var tree = Uri.Parse(folderUri)!;
        var found = new List<DeviceFile>();
        var folders = new Queue<(string Id, string Name, int Depth)>();
        folders.Enqueue((DocumentsContract.GetTreeDocumentId(tree)!, FolderName(folderUri), 0));
        int seen = 0;
        while (seen < MaxEntries && folders.TryDequeue(out var folder))
        {
            try
            {
                using var c = Resolver.Query(DocumentsContract.BuildChildDocumentsUriUsingTree(tree, folder.Id)!, Columns, null, null, null);
                while (c is not null && c.MoveToNext() && seen++ < MaxEntries)
                {
                    var (id, name) = (c.GetString(0)!, c.GetString(1) ?? "");
                    if (c.GetString(2) == Folder)
                    {
                        if (folder.Depth < MaxDepth)
                            folders.Enqueue((id, name, folder.Depth + 1));
                        continue;
                    }
                    var modified = c.IsNull(4) ? 0 : c.GetLong(4);
                    found.Add(new DeviceFile(DocumentsContract.BuildDocumentUriUsingTree(tree, id)!.ToString()!, name, folder.Name.Split('/')[^1],
                        c.IsNull(3) ? 0 : c.GetLong(3), modified > 0 ? DateTimeOffset.FromUnixTimeMilliseconds(modified) : null));
                }
            }
            catch (Java.Lang.Exception)
            {
                // A subfolder that can't be read does not hide the others.
            }
        }
        return found;
    }

    public byte[] Read(string uri)
    {
        try
        {
            using var input = Resolver.OpenInputStream(Uri.Parse(uri)!) ?? throw new IOException($"Can't read {uri}");
            using var buffer = new MemoryStream();
            input.CopyTo(buffer);
            return buffer.ToArray();
        }
        catch (Java.Lang.Exception e)
        {
            throw new IOException(e.Message);
        }
    }

    // ---- Writing: new files only, read back ----

    private void WriteNew(Uri uri, byte[] data, string name)
    {
        try
        {
            using (var output = Resolver.OpenOutputStream(uri, "w") ?? throw new IOException($"Can't write {name}"))
                output.Write(data);
        }
        catch (Java.Lang.Exception e)
        {
            throw new IOException(e.Message);
        }
        if (!Read(uri.ToString()!).AsSpan().SequenceEqual(data))
            throw new IOException($"{name}: the copy differs from the original.");
    }

    public async Task<bool> ExportAsync(string path, string name)
    {
        var intent = new Intent(Intent.ActionCreateDocument).AddCategory(Intent.CategoryOpenable)!
            // No known type: Android would otherwise add its own extension.
            .SetType("application/octet-stream")!.PutExtra(Intent.ExtraTitle, name)!;
        if (await Ask(intent) is not { Data: { } uri })
            return false;
        // The system picker lets the user choose an existing file: it could be an original save.
        if (Read(uri.ToString()!).Length > 0)
            throw AppDirs.AlreadyExists(Describe(uri).Name);
        WriteNew(uri, await File.ReadAllBytesAsync(path), name);
        return true;
    }

    public void CopyToNewFolder(string folderUri, string name, IReadOnlyList<string> paths)
    {
        try
        {
            var tree = Uri.Parse(folderUri)!;
            var root = DocumentsContract.BuildDocumentUriUsingTree(tree, DocumentsContract.GetTreeDocumentId(tree))!;
            // createDocument never replaces: if the name is taken, the system picks another one.
            var folder = DocumentsContract.CreateDocument(Resolver, root, Folder, name) ?? throw new IOException($"Can't create {name}");
            foreach (var path in paths)
            {
                var file = Path.GetFileName(path);
                var uri = DocumentsContract.CreateDocument(Resolver, folder, "application/octet-stream", file) ?? throw new IOException($"Can't create {file}");
                WriteNew(uri, File.ReadAllBytes(path), file);
            }
        }
        catch (Java.Lang.Exception e)
        {
            throw new IOException(e.Message);
        }
    }

    public void ShowKeyboard() => activity.RunOnUiThread(activity.ShowKeyboard);
}
