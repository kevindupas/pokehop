#!/usr/bin/env bash
# Builds the interface, then the Android APK (arm64), in dist/android/.
# Usage: scripts/build-android.sh [Debug|Release]   (default: Release)
# Signed with a debug key, unless ANDROID_KEYSTORE (file), ANDROID_KEY_ALIAS and ANDROID_KEYSTORE_PASSWORD are set.
# Needs: dotnet workload install android, the Android SDK (ANDROID_HOME) and JDK 17 or 21 (JAVA_HOME).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONFIG="${1:-Release}"
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
# .NET for Android refuses the versions above 21: on macOS, fall back to an installed 21 or 17.
JAVA_MAJOR="$("${JAVA_HOME:-/usr}/bin/java" -version 2>&1 | sed -nE 's/.*version "([0-9]+).*/\1/p' || true)"
if [[ ! "$JAVA_MAJOR" =~ ^(17|21)$ && -x /usr/libexec/java_home ]]; then
  JAVA_HOME="$(/usr/libexec/java_home -F -v 21 2>/dev/null || /usr/libexec/java_home -F -v 17)"
fi
export JAVA_HOME

# Same version as the desktop app: 0.1.3 → version code 103, always higher from one release to the next.
VERSION="$(sed -nE 's/^ *"version": "([0-9]+\.[0-9]+\.[0-9]+)".*/\1/p' "$ROOT/app/src-tauri/tauri.conf.json" | head -1)"
[[ -n "$VERSION" ]] || { echo "No version found in tauri.conf.json" >&2; exit 1; }
IFS=. read -r MAJOR MINOR PATCH <<< "$VERSION"
ARGS=(-p:ApplicationDisplayVersion="$VERSION" -p:ApplicationVersion=$((MAJOR * 10000 + MINOR * 100 + PATCH)))
if [[ -n "${ANDROID_KEYSTORE:-}" ]]; then
  : "${ANDROID_KEY_ALIAS:?}" "${ANDROID_KEYSTORE_PASSWORD:?}"
  export ANDROID_KEYSTORE_PASSWORD
  # The password is read from the environment, never written on the command line.
  ARGS+=(-p:AndroidKeyStore=true -p:AndroidSigningKeyStore="$ANDROID_KEYSTORE" -p:AndroidSigningKeyAlias="$ANDROID_KEY_ALIAS"
    -p:AndroidSigningStorePass=env:ANDROID_KEYSTORE_PASSWORD -p:AndroidSigningKeyPass=env:ANDROID_KEYSTORE_PASSWORD)
fi

(cd "$ROOT/app" && npm run build)

dotnet build "$ROOT/src/PokeHop.Android" -c "$CONFIG" \
  -p:AndroidSdkDirectory="$ANDROID_HOME" -p:JavaSdkDirectory="$JAVA_HOME" \
  -p:EmbedAssembliesIntoApk=true "${ARGS[@]}"

mkdir -p "$ROOT/dist/android"
cp "$ROOT/src/PokeHop.Android/bin/$CONFIG/net10.0-android/dev.kevindupas.pokehop-Signed.apk" "$ROOT/dist/android/PokeHop-$CONFIG.apk"
echo "APK ready: $ROOT/dist/android/PokeHop-$CONFIG.apk"
