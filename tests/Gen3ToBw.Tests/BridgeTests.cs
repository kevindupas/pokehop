using System.Text.Json;
using PokeHop.Mobile;

namespace Gen3ToBw.Tests;

public class BridgeTests
{
    private static async Task<JsonElement> Call(Bridge bridge, string request)
        => JsonDocument.Parse(await bridge.HandleAsync(request)).RootElement;

    [Fact]
    public async Task Answers_with_the_id_and_the_engine_versions()
    {
        var r = await Call(new Bridge("1.2.3"), """{ "id": 7, "command": "app_info", "args": {} }""");
        Assert.Equal(7, r.GetProperty("id").GetInt64());
        Assert.Equal("26.12.2", r.GetProperty("result").GetProperty("pkhexVersion").GetString());
        Assert.Equal("1.2.3", r.GetProperty("result").GetProperty("appVersion").GetString());
    }

    [Theory]
    [InlineData("""{ "id": 1, "command": "rm" }""", "usage")]
    [InlineData("not json", "error")]
    public async Task Bad_requests_become_errors(string request, string kind)
    {
        var r = await Call(new Bridge("1.2.3"), request);
        Assert.False(r.TryGetProperty("result", out _));
        Assert.Equal(kind, r.GetProperty("error").GetProperty("kind").GetString());
    }

    [Fact]
    public async Task Errors_keep_their_key_and_params_for_the_translation()
    {
        var bridge = new Bridge("1.2.3");
        bridge.Register("fail", _ => throw new AppException("error", "Not found: a", "not_found", new Dictionary<string, string> { ["path"] = "a" }));
        var e = (await Call(bridge, """{ "id": 1, "command": "fail" }""")).GetProperty("error");
        Assert.Equal("not_found", e.GetProperty("key").GetString());
        Assert.Equal("a", e.GetProperty("params").GetProperty("path").GetString());
        Assert.Equal("Not found: a", e.GetProperty("message").GetString());
    }

    [Fact]
    public async Task Commands_never_overlap()
    {
        var bridge = new Bridge("1.2.3");
        int running = 0, most = 0;
        bridge.Register("slow", _ =>
        {
            most = Math.Max(most, Interlocked.Increment(ref running));
            Thread.Sleep(20);
            Interlocked.Decrement(ref running);
            return null;
        });
        await Task.WhenAll(Enumerable.Range(1, 5).Select(i => bridge.HandleAsync($$"""{ "id": {{i}}, "command": "slow" }""")));
        Assert.Equal(1, most);
    }
}
