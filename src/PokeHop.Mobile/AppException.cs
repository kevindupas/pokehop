namespace PokeHop.Mobile;

/// <summary>
/// Error returned to the front end, same shape as on desktop (AppError in model.rs): <paramref name="key"/> is
/// the text to show in the user's language, <paramref name="message"/> the English fallback.
/// </summary>
public sealed class AppException(string kind, string message, string? key = null, IReadOnlyDictionary<string, string>? args = null)
    : Exception(message)
{
    public string Kind { get; } = kind;
    public string? Key { get; } = key;
    public IReadOnlyDictionary<string, string> Params { get; } = args ?? new Dictionary<string, string>();
}
