using Android.Content;
using Android.Webkit;

namespace PokeHop.Droid;

/// <summary>Serves the interface from the APK. Nothing else is ever loaded in the WebView.</summary>
internal sealed class AppWebViewClient(Context context, Action loaded) : WebViewClient
{
    public override void OnPageFinished(WebView? view, string? url) => loaded();

    /// <summary>Domain reserved by Android for the pages of an app: it never reaches the network.</summary>
    public const string Origin = "https://appassets.androidplatform.net";

    private const string Csp = "default-src 'self'; connect-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:";

    /// <summary>Links of the documentation open in the browser, never in the app.</summary>
    public override bool ShouldOverrideUrlLoading(WebView? view, IWebResourceRequest? request)
    {
        if (request is { Url: { Scheme: "https" } url } && !url.ToString()!.StartsWith(Origin + "/", StringComparison.Ordinal))
        {
            try
            {
                context.StartActivity(new Intent(Intent.ActionView, url));
            }
            catch (ActivityNotFoundException)
            {
                // No browser: nothing to open it with.
            }
        }
        return true;
    }

    public override WebResourceResponse? ShouldInterceptRequest(WebView? view, IWebResourceRequest? request)
    {
        var url = request?.Url;
        if (url is null || url.Scheme == "data")
            return null;
        if ($"{url.Scheme}://{url.Authority}" == Origin && url.Path is { } path && !path.Contains(".."))
        {
            try
            {
                var headers = new Dictionary<string, string> { ["Content-Security-Policy"] = Csp };
                return new WebResourceResponse(Mime(path), "utf-8", 200, "OK", headers, context.Assets!.Open("www" + path));
            }
            catch (Java.IO.IOException)
            {
                // Not in the APK: 404 below.
            }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new Dictionary<string, string>(), new MemoryStream());
    }

    private static string Mime(string path) => Path.GetExtension(path).ToLowerInvariant() switch
    {
        ".html" => "text/html",
        ".js" => "text/javascript",
        ".css" => "text/css",
        ".svg" => "image/svg+xml",
        ".png" => "image/png",
        ".webp" => "image/webp",
        ".woff2" => "font/woff2",
        ".json" => "application/json",
        _ => "application/octet-stream",
    };
}
