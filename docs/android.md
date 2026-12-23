---
title: Android and AYN Thor
nav_order: 2.5
---

# Android and AYN Thor
{: .no_toc }

PokeHop also runs on Android, with the same routes, the same conversions and the same checks as on a
computer. Nothing else is needed: no computer, no account. It has two layouts of its own, one for a
phone and one for the two screens of the AYN Thor.

1. TOC
{:toc}

## Install

You need **Android 10 or later** on a 64-bit (arm64) device.

1. On the device, download `PokeHop_x.y.z_android.apk` from the
   [latest release](https://github.com/kevindupas/pokehop/releases/latest).
2. Open it. Android asks once to allow your browser to install apps: accept, then **Install**.
3. To update later, install the new version over the old one: your settings, journal and backups stay.

{: .note }
PokeHop is not on the Play Store. Only install it from the release page above.

## On a phone

![PokeHop on a phone: the routes, the saves, a box, the arrival](assets/shots/android-phone.webp)

Hold the phone on its side. The box is on the left, the Pokémon you pressed on the right.

- **Press** a Pokémon to see it, press it again to take it along or leave it.
- **Slide** sideways to change box. The name of the box opens the list of them all.
- **Hold**, then slide over several Pokémon, to tick them in one go.

## On the AYN Thor

![PokeHop on the two screens of the AYN Thor](assets/shots/android-thor.webp)

PokeHop uses both screens, like a DS. Everything you press is on the **lower screen**; the **upper
screen** shows the Pokémon you are on, all your boxes at a glance, and the transfer as it happens.

The buttons do everything too, and each one on the screen shows its key:

| Button | What it does |
|---|---|
| D-pad or stick | Move |
| **A** | Confirm |
| **B** | Back |
| **X** | The other action on the page: add a game, options… |
| **L** / **R** | Previous or next box |
| **Start** (+) | The main button: next, transfer… |

A gamepad connected to a phone works the same way.

## Add your saves

**Add a game** offers three ways:

- **A folder**: the one where your emulator keeps its saves. PokeHop finds every game in it, `.sav` and
  RetroArch's `.srm` included, and remembers it.
- **A single file**, wherever it is on the device.
- **The 3DS**, over Wi-Fi, for a game backed up with Checkpoint: see [Wireless 3DS](wireless-3ds.md).

{: .note }
Android doesn't let apps open some folders, such as `Android/data` or the whole of Download. If your
emulator keeps its saves there, pick the file on its own or change the emulator's save folder.

## Get the new save

PokeHop works on copies: the saves you give it are only read. Once the transfer is written and checked,
**Save a copy** puts the new save where you want on the device, and **Send to the 3DS** puts it in a new
Checkpoint backup.

{: .warning }
Uninstalling an Android app deletes everything it holds, the transfer journal and backups included. In
**Settings**, choose a **folder for copies**: PokeHop also keeps the new saves, the originals and the
journal there.

## Languages

The names of the Pokémon, moves and games are in all six languages. The guide and some texts made for
Android are only in English and French for now; the other languages show them in English.
