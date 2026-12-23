using System.Reflection;
using PKHeX.Core;

namespace PokeHop.Mobile;

/// <summary>Versions of the app and of PKHeX.Core, shown in the settings.</summary>
public sealed record AppInfo(string AppVersion, string PkhexVersion)
{
    public static AppInfo For(string appVersion)
    {
        var pkhex = typeof(PKM).Assembly;
        var version = pkhex.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
            ?? pkhex.GetName().Version?.ToString() ?? "?";
        return new AppInfo(appVersion, version.Split('+')[0]); // without the commit
    }
}
