using Android.App;
using Android.Content;
using Android.Content.PM;
using Android.Graphics;
using Android.OS;
using Android.Views;
using Android.Webkit;
using AndroidX.WebKit;
using PokeHop.Mobile;

namespace PokeHop.Droid;

/// <summary>The only activity: shows the interface in a WebView and links it to the engine.</summary>
[Activity(MainLauncher = true, Exported = true, LaunchMode = LaunchMode.SingleTask,
    Theme = "@android:style/Theme.Material.NoActionBar",
    // Always on its side, whichever way up.
    ScreenOrientation = ScreenOrientation.SensorLandscape,
    // The page adapts by itself: rotating or plugging a gamepad must not restart it.
    ConfigurationChanges = ConfigChanges.Orientation | ConfigChanges.ScreenSize | ConfigChanges.SmallestScreenSize
        | ConfigChanges.ScreenLayout | ConfigChanges.Density | ConfigChanges.UiMode | ConfigChanges.Keyboard
        | ConfigChanges.KeyboardHidden | ConfigChanges.Navigation | ConfigChanges.FontScale)]
public sealed class MainActivity : Activity
{
    /// <summary>--color-ink-950, the background of the interface (app/src/index.css).</summary>
    internal static readonly Color Background = Color.ParseColor("#0a0e17");

    private WebView? web;
    private SecondScreen? second;
    private AndroidDevice? device;

    protected override void OnCreate(Bundle? savedInstanceState)
    {
        base.OnCreate(savedInstanceState);
#if DEBUG
        WebView.SetWebContentsDebuggingEnabled(true);
#endif
        device = new AndroidDevice(this);
        var bridge = App.Create(PackageManager!.GetPackageInfo(PackageName!, 0)?.VersionName ?? "?",
            new AppDirs(FilesDir!.AbsolutePath, CacheDir!.AbsolutePath), device,
            new HttpClient { Timeout = TimeSpan.FromSeconds(20) });
        web = NewPage(this, bridge, "");
        var root = NewRoot();
        second = new SecondScreen(this, bridge, root, web, () => NewPage(this, bridge, "#companion"), Run);
        root.AddView(web, new Android.Widget.FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MatchParent, ViewGroup.LayoutParams.MatchParent));
        SetContentView(root);
        if (!OperatingSystem.IsAndroidVersionAtLeast(35)) // from Android 15 on, the bars are transparent
        {
            // Otherwise Android keeps a strip free beside the camera; InsetsListener does what is needed.
            if (OperatingSystem.IsAndroidVersionAtLeast(30))
                Window?.SetDecorFitsSystemWindows(false);
            Window?.SetStatusBarColor(Background);
            Window?.SetNavigationBarColor(Background);
        }
        Window?.SetBackgroundDrawable(new Android.Graphics.Drawables.ColorDrawable(Background));
        HideBars();
    }

    /// <summary>What holds a page on a screen.</summary>
    internal Android.Widget.FrameLayout NewRoot()
    {
        var root = new Android.Widget.FrameLayout(this);
        root.SetBackgroundColor(Background);
        root.SetOnApplyWindowInsetsListener(new InsetsListener(this));
        return root;
    }

    /// <summary>A page of the interface, linked to the engine.</summary>
    private WebView NewPage(Context context, Bridge bridge, string page)
    {
        var view = new WebView(context);
        view.SetBackgroundColor(Background);
        if (OperatingSystem.IsAndroidVersionAtLeast(26))
            view.DefaultFocusHighlightEnabled = false; // a grey veil over the page while the gamepad is used
        view.Settings.JavaScriptEnabled = true;
        view.Settings.DomStorageEnabled = true; // settings of the interface (localStorage)
        view.Settings.MediaPlaybackRequiresUserGesture = false; // the upper screen is never touched, but its animation has sounds
        view.Settings.AllowFileAccess = false;
        view.Settings.AllowContentAccess = false;
        view.SetWebViewClient(new AppWebViewClient(this, ShowSafeArea));
        if (!WebViewFeature.IsFeatureSupported(WebViewFeature.WebMessageListener))
            throw new NotSupportedException("Android System WebView is too old: update it from the Play Store.");
        // Only the app's own pages get the link to the engine.
        WebViewCompat.AddWebMessageListener(view, "pokehop", [AppWebViewClient.Origin], new BridgeListener(this, bridge));
        view.LoadUrl(AppWebViewClient.Origin + "/index.html" + page);
        return view;
    }

    /// <summary>Room taken by the camera on each side, in pixels of the page: its background goes under it, not its content.</summary>
    private (int Left, int Right) camera;

    private void ShowSafeArea()
        => Run($"document.documentElement.style.setProperty('--safe-l','{camera.Left}px');document.documentElement.style.setProperty('--safe-r','{camera.Right}px')");

    private void Run(string script) => web?.EvaluateJavascript(script, null);

    protected override void OnStart()
    {
        base.OnStart();
        second?.Start();
    }

    protected override void OnStop()
    {
        second?.Stop();
        base.OnStop();
    }

    /// <summary>On its side, the screen is low: the system bars give their room, and come back with a swipe.</summary>
    private void HideBars()
    {
        if (!OperatingSystem.IsAndroidVersionAtLeast(30) || Window?.InsetsController is not { } bars)
            return;
        Window.Attributes!.LayoutInDisplayCutoutMode = LayoutInDisplayCutoutMode.Always; // the page keeps clear of it (ShowSafeArea)
        bars.SystemBarsBehavior = (int)WindowInsetsControllerBehavior.ShowTransientBarsBySwipe;
        if (Resources?.Configuration?.Orientation == Android.Content.Res.Orientation.Landscape)
            bars.Hide(WindowInsets.Type.SystemBars());
        else
            bars.Show(WindowInsets.Type.SystemBars());
    }

    public override void OnConfigurationChanged(Android.Content.Res.Configuration newConfig)
    {
        base.OnConfigurationChanged(newConfig);
        HideBars();
    }

    /// <summary>The page decides: close a dialog, previous step, home. On the home page, it asks to leave.</summary>
#pragma warning disable CS0672, CA1422 // The manifest keeps this callback on every version.
    public override void OnBackPressed()
        => web?.EvaluateJavascript("window.dispatchEvent(new Event('pokehop:back', { cancelable: true }))", new BackResult(this));
#pragma warning restore CS0672, CA1422

    protected override void OnActivityResult(int requestCode, Result resultCode, Intent? data)
    {
        base.OnActivityResult(requestCode, resultCode, data);
        device?.OnResult(requestCode, resultCode == Result.Ok ? data : null);
    }

    /// <summary>Gamepad: the buttons become actions of the interface (app/src/lib/pad.ts).</summary>
    public override bool DispatchKeyEvent(KeyEvent? e) => OnGamepadKey(e) || base.DispatchKeyEvent(e);

    internal bool OnGamepadKey(KeyEvent? e)
    {
        var action = e?.KeyCode switch
        {
            Keycode.DpadUp => "up",
            Keycode.DpadDown => "down",
            Keycode.DpadLeft => "left",
            Keycode.DpadRight => "right",
            Keycode.ButtonA or Keycode.DpadCenter => "press",
            Keycode.ButtonB => "back",
            Keycode.ButtonX => "mark",
            Keycode.ButtonY => "extra",
            Keycode.ButtonL1 => "previous",
            Keycode.ButtonR1 => "next",
            Keycode.ButtonStart => "menu",
            _ => null,
        };
        if (action is null)
            return false;
        // Held down: only moving repeats.
        if (e!.Action == KeyEventActions.Down && (e.RepeatCount == 0 || action is "up" or "down" or "left" or "right"))
            Pad(action);
        return true;
    }

    private void Pad(string action)
    {
        if (action == "back")
        {
            if (!HideKeyboard())
                OnBackPressed();
            return;
        }
        web?.EvaluateJavascript($"window.dispatchEvent(new CustomEvent('pokehop:pad', {{ detail: '{action}' }}))", null);
    }

    // Stick, or directional pad sent as an axis (many handhelds): it only tells when it changes, so it repeats here.
    private const float Pushed = 0.6f;
    private const long FirstRepeat = 400, NextRepeats = 130;
    private string? pushed;
    private Java.Lang.Runnable? repeat;

    public override bool DispatchGenericMotionEvent(MotionEvent? e) => OnGamepadStick(e) || base.DispatchGenericMotionEvent(e);

    internal bool OnGamepadStick(MotionEvent? e)
    {
        if (e is null || (e.Source & InputSourceType.Joystick) != InputSourceType.Joystick || e.Action != MotionEventActions.Move)
            return false;
        var direction = Direction(e.GetAxisValue(Axis.HatX), e.GetAxisValue(Axis.HatY)) ?? Direction(e.GetAxisValue(Axis.X), e.GetAxisValue(Axis.Y));
        if (direction == pushed)
            return true;
        pushed = direction;
        repeat ??= new Java.Lang.Runnable(() =>
        {
            if (pushed is null)
                return;
            Pad(pushed);
            web?.PostDelayed(repeat, NextRepeats);
        });
        web?.RemoveCallbacks(repeat);
        if (direction is not null)
        {
            Pad(direction);
            web?.PostDelayed(repeat, FirstRepeat);
        }
        return true;
    }

    private static string? Direction(float x, float y)
        => Math.Max(Math.Abs(x), Math.Abs(y)) < Pushed ? null
            : Math.Abs(x) > Math.Abs(y) ? (x > 0 ? "right" : "left") : (y > 0 ? "down" : "up");

    /// <summary>A button held while the app leaves the screen is never seen released.</summary>
    protected override void OnPause()
    {
        pushed = null;
        base.OnPause();
    }

    private Android.Views.InputMethods.InputMethodManager? InputMethods
        => GetSystemService(InputMethodService) as Android.Views.InputMethods.InputMethodManager;

    /// <summary>False if the keyboard was not shown.</summary>
    private bool HideKeyboard()
        => OperatingSystem.IsAndroidVersionAtLeast(30) && web?.RootWindowInsets?.IsVisible(WindowInsets.Type.Ime()) == true
            && InputMethods?.HideSoftInputFromWindow(web.WindowToken, 0) == true;

    /// <summary>A text field was chosen with the gamepad.</summary>
    internal void ShowKeyboard()
    {
        web?.RequestFocus();
        InputMethods?.ShowSoftInput(web, Android.Views.InputMethods.ShowFlags.Implicit);
    }

    protected override void OnDestroy()
    {
        web?.Destroy();
        web = null;
        base.OnDestroy();
    }

    /// <summary>dispatchEvent returns false when the page handled the event.</summary>
    private sealed class BackResult(Activity activity) : Java.Lang.Object, IValueCallback
    {
        public void OnReceiveValue(Java.Lang.Object? value)
        {
            if (value?.ToString() != "false")
                activity.MoveTaskToBack(true);
        }
    }

    /// <summary>Keeps the interface clear of the system bars, the camera cutout and the keyboard.</summary>
    private sealed class InsetsListener(MainActivity activity) : Java.Lang.Object, View.IOnApplyWindowInsetsListener
    {
        public WindowInsets OnApplyWindowInsets(View v, WindowInsets insets)
        {
            if (OperatingSystem.IsAndroidVersionAtLeast(30))
            {
                var bars = insets.GetInsets(WindowInsets.Type.SystemBars() | WindowInsets.Type.Ime());
                var cutout = insets.GetInsets(WindowInsets.Type.DisplayCutout());
                v.SetPadding(bars.Left, Math.Max(bars.Top, cutout.Top), bars.Right, Math.Max(bars.Bottom, cutout.Bottom));
                var density = activity.Resources?.DisplayMetrics?.Density ?? 1;
                int Page(int pixels) => (int)Math.Ceiling(Math.Max(0, pixels) / density);
                if (activity.web?.Parent == v)
                {
                    activity.camera = (Page(cutout.Left - bars.Left), Page(cutout.Right - bars.Right));
                    activity.ShowSafeArea();
                }
            }
            else
            {
#pragma warning disable CA1422 // Android 10 only.
                v.SetPadding(insets.SystemWindowInsetLeft, insets.SystemWindowInsetTop, insets.SystemWindowInsetRight, insets.SystemWindowInsetBottom);
#pragma warning restore CA1422
            }
            return insets;
        }
    }

    private sealed class BridgeListener(Activity activity, Bridge bridge) : Java.Lang.Object, WebViewCompat.IWebMessageListener
    {
        public async void OnPostMessage(WebView? view, WebMessageCompat? message, Android.Net.Uri? sourceOrigin, bool isMainFrame, JavaScriptReplyProxy? replyProxy)
        {
            if (!isMainFrame || message?.Data is not { } request)
                return;
            var answer = await bridge.HandleAsync(request).ConfigureAwait(false); // never throws
            activity.RunOnUiThread(() =>
            {
                if (!activity.IsDestroyed)
                    replyProxy?.PostMessage(answer);
            });
        }
    }
}
