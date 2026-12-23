<p align="center">
  <img src="app/src-tauri/icons/app-icon.svg" alt="PokeHop" width="128" height="128">
</p>

<h1 align="center">PokeHop</h1>

<p align="center">
  <b>Move your Pokémon from old saves to newer games, in one hop.</b><br>
  Every Pokémon goes through the official conversions, then through PKHeX's legality check.
</p>

<p align="center">
  <a href="https://github.com/kevindupas/pokehop/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/kevindupas/pokehop?style=flat-square&color=4fc3f7&label=release&cacheSeconds=3600"></a>
  <a href="https://github.com/kevindupas/pokehop/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/kevindupas/pokehop/total?style=flat-square&color=66bb6a&cacheSeconds=3600"></a>
  <img alt="macOS, Windows, Linux, Android" src="https://img.shields.io/badge/macOS%20·%20Windows%20·%20Linux%20·%20Android-1b2233?style=flat-square">
  <img alt=".NET 10" src="https://img.shields.io/badge/.NET-10-512bd4?style=flat-square&logo=dotnet&logoColor=white">
  <img alt="Tauri 2" src="https://img.shields.io/badge/Tauri-2-24c8db?style=flat-square&logo=tauri&logoColor=white">
  <img alt="PKHeX.Core" src="https://img.shields.io/badge/PKHeX.Core-26.12-e53935?style=flat-square">
  <img alt="6 languages" src="https://img.shields.io/badge/languages-EN%20FR%20ES%20DE%20IT%20JA-ffb300?style=flat-square">
</p>

<p align="center">
  <a href="https://github.com/kevindupas/pokehop/releases/latest"><b>Download</b></a>
  &nbsp;·&nbsp;
  <a href="https://kevindupas.github.io/pokehop/"><b>Documentation</b></a>
  &nbsp;·&nbsp;
  <a href="https://kevindupas.github.io/pokehop/android.html"><b>Android &amp; AYN Thor</b></a>
  &nbsp;·&nbsp;
  <a href="https://kevindupas.github.io/pokehop/faq.html"><b>FAQ</b></a>
</p>

<p align="center">
  <img src="docs/assets/hero.webp" alt="PokeHop on a computer, on a phone and on the two screens of the AYN Thor" width="100%">
</p>

## Why PokeHop?

Moving a Gen 3 team to Black and White the official way takes a DS with a Game Boy Advance slot,
Pal Park (six Pokémon a day), then Poké Transfer between two DS systems. PokeHop does the whole trip
on your computer or your phone, for hundreds of Pokémon at once, and gives you **exactly what the official tools
would have given you**. From there, your Pokémon continue on the real route: Poké Transporter →
Pokémon Bank → Pokémon HOME.

- **Legitimate only**: The same conversions as Pal Park, Poké Transfer and Poké Transporter, then PKHeX's `LegalityAnalysis`. No "force" mode.
- **Your saves are safe**: Input saves are never changed. A dated backup comes first, and the new save is a separate file, checked by reading it back.
- **In bulk**: Several saves in one trip, boxes filled 30 at a time, and nothing already in your save is ever overwritten.
- **Fixes, if you want**: A Pokémon that knows an HM or holds Mail can be fixed the way the game allows: Move Deleter, Move Reminder, Mail taken back.
- **Wireless 3DS**: Fetch the save from Checkpoint and send the new one back over Wi-Fi, with ftpd.
- **In your pocket**: The Android app does it all without a computer, on a phone or on the two screens of the AYN Thor.
- **Built-in documentation**: Every step explained with screenshots, right inside the app. Works offline.
- **6 languages**: English, French, Spanish, German, Italian and Japanese. The language never changes the Pokémon written.

## Where can my Pokémon go?

| Route | From | To |
|---|---|---|
| **Gen 3 → Black/White** | Ruby, Sapphire, Emerald, FireRed, LeafGreen | Black, White, Black 2, White 2 |
| **Gen 1/2 → Virtual Console** | Red, Blue, Yellow, Gold, Silver, Crystal | The 3DS Virtual Console game, for Poké Transporter |
| **Advanced transfer** | Any save from Gen 1 to Gen 6 | Any later game, up to Ultra Sun and Ultra Moon |

The first two follow Nintendo's steps exactly. The advanced transfer is a shortcut that skips the
consoles in between, but each Pokémon still goes through every official conversion on the way.

## On Android, and on both screens of the AYN Thor

<table>
  <tr>
    <td width="42%"><img src="docs/assets/transfer.webp" alt="A transfer on the AYN Thor: the Pokémon fly from Emerald to Black on the upper screen"></td>
    <td>
      <b>Used like a DS.</b> Press on the lower screen; the upper one shows the Pokémon, your boxes, and the
      trip as it happens. Touch and buttons both do everything.<br><br>
      <b>A real phone layout.</b> The box on the left, the Pokémon on the right, everything under your thumbs.<br><br>
      <b>Finds your saves.</b> Link your emulator's folder once (RetroArch <code>.srm</code> included), open a
      single file, or fetch the save from the 3DS over Wi-Fi.<br><br>
      <b>Same engine, same rules.</b> PKHeX.Core runs on the device: same conversions, same legality check, and
      your saves are only ever read.<br><br>
      <a href="https://kevindupas.github.io/pokehop/android.html"><b>Android and AYN Thor guide →</b></a>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/assets/shots/android-phone.webp" alt="PokeHop on a phone: the routes, the saves, a box, the arrival" width="100%">
</p>

## On a computer

<table>
  <tr>
    <td><img src="docs/assets/shots/gen3-pokemon.webp" alt="Picking the Gen 3 Pokémon"></td>
    <td><img src="docs/assets/shots/gen3-bw.webp" alt="Black/White preview"></td>
  </tr>
  <tr>
    <td align="center"><sub>Pick the Pokémon, box by box</sub></td>
    <td align="center"><sub>See where they land in Black/White</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/shots/adv-board.webp" alt="Advanced transfer"></td>
    <td><img src="docs/assets/shots/docs.webp" alt="Built-in documentation"></td>
  </tr>
  <tr>
    <td align="center"><sub>Advanced transfer, up to Ultra Sun and Ultra Moon</sub></td>
    <td align="center"><sub>The documentation, inside the app</sub></td>
  </tr>
</table>

## Download

Get the file for your system from the
**[latest release](https://github.com/kevindupas/pokehop/releases/latest)**.

| System | File | First launch |
|---|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/icons/apple-white.svg"><img src="docs/assets/icons/apple-black.svg" width="18" height="18" align="top" alt=""></picture> **macOS** (Apple Silicon) | `.dmg` | Drag PokeHop to Applications. The app isn't signed by Apple yet: the first time, right-click it and choose **Open**. |
| <img src="docs/assets/icons/windows-11.svg" width="18" height="18" align="top" alt=""> **Windows** | `-setup.exe` | If SmartScreen stops it, click **More info**, then **Run anyway**. |
| <img src="docs/assets/icons/tux.svg" width="18" height="18" align="top" alt=""> **Linux** | `.AppImage` or `.deb` | `chmod +x` the AppImage and run it, or install the `.deb`. |
| <img src="docs/assets/icons/android.svg" width="18" height="18" align="top" alt=""> **Android** (10 or later, arm64) | `_android.apk` | Open it on the device and allow your browser to install apps. The same file is for phones and for the AYN Thor. |

> [!NOTE]
> The Windows, Linux and Android versions are new: the first time, send two or three Pokémon. If something doesn't work, please
> [open an issue](https://github.com/kevindupas/pokehop/issues).

Then follow **[Before you start](https://kevindupas.github.io/pokehop/getting-started.html)**:
what you need, and how to get your saves out of your games.

## Command line

Everything the app does is also available as a command line tool, `pokehop`:

```bash
pokehop list                         # what's in your Gen 3 saves
pokehop plan                         # full simulation, nothing written
pokehop apply                        # writes a new Black/White save
pokehop vc --save Crystal.sav        # Gen 1/2: what Poké Transporter will send
```

See the [command line guide](https://kevindupas.github.io/pokehop/cli.html) for every option.

## Build from source

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download), Node.js and Rust.

```bash
git clone https://github.com/kevindupas/pokehop.git
cd pokehop
dotnet test                    # .NET tests
scripts/build-sidecar.sh       # the command line tool the app runs
cd app
npm install
npm run tauri dev              # the app, in development
npm run tauri build            # the installer for your system
cd .. && scripts/build-android.sh   # the Android app (needs the Android SDK)
```

More in [Development](https://kevindupas.github.io/pokehop/development.html): project layout,
screenshots, releases.

## Credits

- [PKHeX.Core](https://github.com/kwsch/PKHeX) by Kaphotics and contributors: conversions and legality
  checks.
- [Checkpoint](https://github.com/BernardoGiordano/Checkpoint) and
  [ftpd](https://github.com/mtheall/ftpd), on the 3DS side.
- Built with [Tauri](https://tauri.app), [React](https://react.dev) and [.NET](https://dotnet.microsoft.com).

---

<p align="center">
  <sub>Pokémon is a trademark of Nintendo, Creatures Inc. and GAME FREAK inc. PokeHop is not affiliated with them.</sub>
</p>
