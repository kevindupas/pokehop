using System.Text.Json;
using Gen3ToBw.Core;

namespace PokeHop.Mobile;

/// <summary>
/// Link between the web interface and the engine. A request is <c>{ id, command, args }</c>; the answer is
/// <c>{ id, result }</c> or <c>{ id, error }</c>. Only the registered commands can be called.
/// </summary>
public sealed class Bridge
{
    private readonly Dictionary<string, (Func<JsonElement, Task<object?>> Run, bool Exclusive)> commands = new(StringComparer.Ordinal);

    // PKHeX.Core and the texts have global settings: one command at a time.
    private readonly SemaphoreSlim gate = new(1, 1);

    public Bridge(string appVersion) => Register("app_info", _ => AppInfo.For(appVersion));

    /// <summary>A command of the engine: never two at once.</summary>
    public void Register(string command, Func<JsonElement, object?> run)
        => commands.Add(command, (args => Task.FromResult(run(args)), true));

    /// <summary>A command that does not touch PKHeX.Core (files, network): the others do not wait for it.</summary>
    public void RegisterAsync(string command, Func<JsonElement, Task<object?>> run) => commands.Add(command, (run, false));

    /// <summary>Handles one request. Never throws: every failure becomes an error for the front end.</summary>
    public async Task<string> HandleAsync(string request)
    {
        long id = 0;
        try
        {
            using var doc = JsonDocument.Parse(request);
            id = doc.RootElement.GetProperty("id").GetInt64();
            var command = doc.RootElement.GetProperty("command").GetString() ?? "";
            if (!commands.TryGetValue(command, out var entry))
                throw new AppException("usage", $"Not available on Android yet: {command}");
            var args = doc.RootElement.TryGetProperty("args", out var a) ? a : default;

            if (entry.Exclusive)
                await gate.WaitAsync().ConfigureAwait(false);
            try
            {
                // Off the caller's thread: a command never blocks the interface.
                var result = await Task.Run(() => entry.Run(args)).ConfigureAwait(false);
                return JsonSerializer.Serialize(new { Id = id, Result = result }, Report.Json);
            }
            finally
            {
                if (entry.Exclusive)
                    gate.Release();
            }
        }
        catch (AppException e)
        {
            return Error(id, e);
        }
        catch (Exception e)
        {
            return Error(id, new AppException("error", e.Message));
        }
    }

    private static string Error(long id, AppException e)
        => JsonSerializer.Serialize(new { Id = id, Error = new { e.Kind, e.Key, e.Params, e.Message } }, Report.Json);
}
