namespace PokeHop.Mobile;

/// <summary>Black/White sprites from PokeAPI, kept in a cache. The app's only Internet source, as on desktop.</summary>
public sealed class Sprites(AppDirs dirs, HttpClient http)
{
    private const string Base = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white";
    private readonly SemaphoreSlim downloads = new(6, 6);

    /// <summary>Data URL, or null if offline or not found (the interface then shows the name).</summary>
    public async Task<string?> GetAsync(int species, bool shiny, bool animated)
    {
        if (species is < 1 or > 649)
            return null;
        var (ext, mime) = animated ? ("gif", "image/gif") : ("png", "image/png");
        var name = $"{(shiny ? "shiny" : "normal")}-{species}.{ext}";
        var file = Path.Combine(dirs.Cache, "sprites", name);
        byte[] data;
        if (File.Exists(file))
        {
            data = await File.ReadAllBytesAsync(file);
        }
        else
        {
            await downloads.WaitAsync();
            try
            {
                data = await http.GetByteArrayAsync($"{Base}/{(animated ? "animated/" : "")}{(shiny ? "shiny/" : "")}{species}.{ext}");
            }
            catch (Exception e) when (e is HttpRequestException or TaskCanceledException or IOException)
            {
                return null;
            }
            finally
            {
                downloads.Release();
            }
            if (data.Length > 512 * 1024 || !data.AsSpan().StartsWith(animated ? "GIF8"u8 : [0x89, (byte)'P', (byte)'N', (byte)'G']))
                return null;
            Directory.CreateDirectory(Path.GetDirectoryName(file)!);
            var tmp = $"{file}.{Guid.NewGuid():N}";
            await File.WriteAllBytesAsync(tmp, data);
            File.Move(tmp, file, overwrite: true);
        }
        return $"data:{mime};base64,{Convert.ToBase64String(data)}";
    }
}
