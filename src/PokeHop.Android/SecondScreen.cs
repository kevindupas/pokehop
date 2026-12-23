using System.Text.Json;
using Android.App;
using Android.Content;
using Android.Hardware.Display;
using Android.OS;
using Android.Views;
using Android.Webkit;
using Android.Widget;
using PokeHop.Mobile;

namespace PokeHop.Droid;

/// <summary>
/// Consoles with two screens (AYN Thor…), used like a DS: the interface goes to the lower screen, under the thumbs,
/// and the upper one shows what it is about (app/src/handheld/scene.ts). Without such a screen, or if it can't be
/// used, everything stays on one screen.
/// </summary>
internal sealed class SecondScreen : Java.Lang.Object, DisplayManager.IDisplayListener
{
    /// <summary>Makers of consoles with two screens. On anything else a second screen is a TV or a cast: left alone.</summary>
    private static readonly string[] Consoles = ["ayn", "ayaneo", "retroid", "moorechip", "anbernic"];

    private readonly MainActivity activity;
    private readonly DisplayManager displays;
    private readonly FrameLayout upperRoot;
    private readonly WebView main;
    private readonly Func<WebView> newUpper;
    private readonly Action<string> toMain;
    private Window? window;
    private WebView? upper;
    private string scene = "null";
    private bool started;

    /// <param name="root">Content of the activity: it holds the interface while there is a single screen.</param>
    /// <param name="main">The interface. It moves from one screen to the other, and keeps its state.</param>
    /// <param name="newUpper">Makes the page of the upper screen.</param>
    /// <param name="toMain">Runs a script in the interface.</param>
    public SecondScreen(MainActivity activity, Bridge bridge, FrameLayout root, WebView main, Func<WebView> newUpper, Action<string> toMain)
    {
        (this.activity, upperRoot, this.main, this.newUpper, this.toMain) = (activity, root, main, newUpper, toMain);
        displays = (DisplayManager)activity.GetSystemService(Context.DisplayService)!;
        bridge.RegisterAsync("companion_on", _ => Task.FromResult<object?>(window is not null));
        bridge.RegisterAsync("companion_scene", _ => Task.FromResult<object?>(scene));
        bridge.RegisterAsync("companion_show", a =>
        {
            scene = a.GetProperty("scene").GetString() ?? "null";
            activity.RunOnUiThread(() => upper?.EvaluateJavascript(Event("scene", scene), null));
            return Task.FromResult<object?>(null);
        });
    }

    private static string Event(string name, string detail)
        => $"window.dispatchEvent(new CustomEvent('pokehop:{name}', {{ detail: {detail} }}))";

    public void Start()
    {
        started = true;
        displays.RegisterDisplayListener(this, null);
        Show();
    }

    public void Stop()
    {
        started = false;
        displays.UnregisterDisplayListener(this);
        Close();
    }

    public void OnDisplayAdded(int displayId) => Show();

    public void OnDisplayChanged(int displayId) => Show();

    public void OnDisplayRemoved(int displayId)
    {
        if (window?.Display?.DisplayId == displayId)
            Close();
    }

    private void Show()
    {
        if (!started || window is not null || activity.IsFinishing || Find() is not { } display)
            return;
        try
        {
            var w = new Window(activity, display);
            w.Show();
            window = w;
        }
        catch (Exception e) when (e is WindowManagerBadTokenException or WindowManagerInvalidDisplayException or Java.Lang.RuntimeException)
        {
            Android.Util.Log.Warn("PokeHop", "Second screen: " + e.Message);
            return;
        }
        Move(main, window.Root);
        upper = newUpper();
        Move(upper, upperRoot);
        main.RequestFocus();
        toMain(Event("dual", "true"));
    }

    private void Close()
    {
        if (window is null)
            return;
        // The interface leaves the screen before it goes: it must not be destroyed with it.
        Move(main, upperRoot);
        upperRoot.RemoveView(upper);
        upper?.Destroy();
        upper = null;
        window.Close();
        window = null;
        toMain(Event("dual", "false"));
    }

    private static void Move(WebView view, FrameLayout to)
    {
        (view.Parent as ViewGroup)?.RemoveView(view);
        to.AddView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MatchParent, ViewGroup.LayoutParams.MatchParent));
    }

    private Display? Find()
    {
        var overlay = false;
#if DEBUG
        // Tests: a simulated screen of the emulator (developer options).
        overlay = Build.Hardware is "ranchu" or "goldfish";
#endif
        var maker = $"{Build.Manufacturer} {Build.Brand}".ToLowerInvariant();
        if (!overlay && !Consoles.Any(maker.Contains))
            return null;
#pragma warning disable CA1422 // Activity.Display needs Android 11.
        var own = activity.WindowManager?.DefaultDisplay?.DisplayId;
#pragma warning restore CA1422
        return displays.GetDisplays()?.FirstOrDefault(d => d.DisplayId != Display.DefaultDisplay && d.DisplayId != own
            && d.IsValid && d.State != DisplayState.Off && !d.Flags.HasFlag(DisplayFlags.Private)
            && (overlay || !IsVirtual(d.Name)));
    }

    /// <summary>Screen recording, casting…</summary>
    private static bool IsVirtual(string? name)
        => name is not null && new[] { "virtual", "overlay", "cast", "record", "mirror", "scrcpy" }
            .Any(w => name.Contains(w, StringComparison.OrdinalIgnoreCase));

    private sealed class Window(MainActivity activity, Display display) : Presentation(activity, display)
    {
        public FrameLayout Root { get; } = activity.NewRoot();

        protected override void OnCreate(Bundle? savedInstanceState)
        {
            base.OnCreate(savedInstanceState);
            SetContentView(Root);
            if (base.Window is not { } w)
                return;
            w.AddFlags(WindowManagerFlags.KeepScreenOn);
            w.SetBackgroundDrawable(new Android.Graphics.Drawables.ColorDrawable(MainActivity.Background));
            if (!OperatingSystem.IsAndroidVersionAtLeast(30))
                return;
#pragma warning disable CA1422 // From Android 15 on, it is already so.
            w.SetDecorFitsSystemWindows(false);
#pragma warning restore CA1422
            if (w.InsetsController is not { } bars)
                return;
            bars.SystemBarsBehavior = (int)WindowInsetsControllerBehavior.ShowTransientBarsBySwipe;
            bars.Hide(WindowInsets.Type.SystemBars());
        }

        // The keys go to the screen touched last: the gamepad must work on both.
        public override bool DispatchKeyEvent(KeyEvent e) => activity.OnGamepadKey(e) || base.DispatchKeyEvent(e);

        public override bool DispatchGenericMotionEvent(MotionEvent ev) => activity.OnGamepadStick(ev) || base.DispatchGenericMotionEvent(ev);

        // By default, Back closes this window.
#pragma warning disable CS0672, CA1422
        public override void OnBackPressed() => activity.OnBackPressed();
#pragma warning restore CS0672, CA1422

        public void Close()
        {
            try
            {
                Dismiss();
            }
            catch (Java.Lang.RuntimeException) // the screen is already gone
            {
            }
        }
    }
}
