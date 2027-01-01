# Deploying SocialLite to Android

This guide covers every way to build and install SocialLite onto your Android phone—whether via USB, a standalone sideloadable APK, cloud builds with EAS, or Expo Go.

> **Looking for iPhone instead?** See [DEPLOY_IOS.md](./DEPLOY_IOS.md).  
> **Hit a build or runtime issue?** Jump to [TROUBLESHOOTING.md](./TROUBLESHOOTING.md).

---

## Choose Your Deployment Method

| Method | Best For | Works Unplugged / Offline? | Local Android SDK Needed? | How It Installs |
| :--- | :--- | :---: | :---: | :--- |
| **Local USB Release Build (`expo run:android --variant release`)** | Fastest standalone install on your own phone | **Yes** | Yes | Compiles & installs directly over USB |
| **Sideloadable Release APK (`./gradlew assembleRelease`)** | Sharing/archiving a `.apk` or installing via `adb install` | **Yes** | Yes | Produces `app-release.apk` you can install on any Android device |
| **EAS Build (Cloud APK)** | Building an APK without installing Android Studio locally | **Yes** | No | Expo cloud builds an `.apk` download link |
| **Expo Go** | Quick preview during development | No (needs Metro on same Wi-Fi) | No | Scan QR code in Expo Go app |

---

## Prerequisites (Local Builds)

1. **Node.js 20+** (`node -v`).
2. **JDK 17** (required by Android Gradle Plugin / React Native). Verify with `java -version`.
   - macOS (Homebrew): `brew install --cask zulu@17` (or Temurin 17).
   - Linux / Windows: Install OpenJDK 17 and set `JAVA_HOME`.
3. **Android Studio & Android SDK** (with **Android SDK Platform**, **Android SDK Build-Tools**, and **Android SDK Platform-Tools** for `adb`):
   - Export `ANDROID_HOME` (typically `~/Library/Android/sdk` on macOS, `~/Android/Sdk` on Linux, `%LOCALAPPDATA%\Android\Sdk` on Windows) and add `$ANDROID_HOME/platform-tools` to your `PATH`.
   - Verify `adb version` works in your terminal.
4. **Enable Developer Options & USB Debugging on your Android phone**:
   - Go to **Settings → About phone** and tap **Build number** 7 times until Developer Options unlock.
   - Go to **Settings → System → Developer options** and enable **USB debugging**.
   - Connect your phone via USB, unlock it, and tap **Allow** on the *"Allow USB debugging?"* prompt.
   - Verify your device appears:
     ```bash
     adb devices
     ```
     You should see your device serial followed by `device` (not `unauthorized`).

---

## Method 1: Local USB Release Build (Recommended)

### 1. Clone and install dependencies

```bash
git clone https://github.com/<owner>/sociallite.git
cd sociallite
npm install
```

### 2. Configure your unique Android Package Name

Update both `ios.bundleIdentifier` and `android.package` in `app.json` to your own reverse-DNS identifier:

```bash
npm run setup -- --bundle-id com.<yourname>.sociallite
```

(Running `npm run setup` without flags will prompt interactively.)

### 3. Prebuild the native Android project

```bash
npx expo prebuild --platform android --clean
```

This generates the `android/` Gradle project from `app.json`.

### 4. Build and install the standalone Release build

With your Android phone connected via USB:

```bash
npx expo run:android --variant release
```

Once Gradle finishes compiling, SocialLite is installed onto your phone with the JS bundle embedded inside the APK—you can unplug immediately and use it anywhere without Metro.

---

## Method 2: Build a Standalone Sideloadable APK + `adb install`

If you want a standalone `.apk` file to install manually or keep on hand:

1. Complete steps 1–3 above (`npm install`, `npm run setup`, `npx expo prebuild --platform android --clean`).
2. Assemble the Release APK with Gradle:
   ```bash
   cd android
   ./gradlew assembleRelease
   cd ..
   ```
   *(On Windows PowerShell/CMD, run `.\gradlew.bat assembleRelease` inside `android/`.)*
3. The APK is written to:
   ```text
   android/app/build/outputs/apk/release/app-release.apk
   ```
4. Install it onto your connected Android phone with `adb`:
   ```bash
   adb install -r android/app/build/outputs/apk/release/app-release.apk
   ```
   The `-r` flag reinstalls over an existing SocialLite install while keeping your WebView cookies and saved settings (`@sociallite/settings/v1`) intact.

> **Signing note for Release APKs:** By default, Expo's generated `android/app/build.gradle` signs `release` builds with the bundled debug keystore so local self-deployment works out of the box. If you intend to distribute or upgrade across machines with a persistent key, generate your own upload keystore with `keytool` and configure `signingConfigs.release` in `android/app/build.gradle`.

---

## Method 3: Cloud APK via EAS Build (No Local Android Studio)

If you don't want to install Android Studio or JDK locally, you can build an installable APK in Expo's cloud:

1. Install EAS CLI and log in:
   ```bash
   npm install -g eas-cli
   eas login
   ```
2. Configure your unique package name (`npm run setup -- --bundle-id com.<yourname>.sociallite`) and initialize EAS:
   ```bash
   eas build:configure
   ```
3. In `eas.json`, ensure your `preview` (or `production`) Android profile sets `"buildType": "apk"`:
   ```json
   {
     "build": {
       "preview": {
         "android": {
           "buildType": "apk"
         }
       }
     }
   }
   ```
4. Run the cloud build:
   ```bash
   eas build --platform android --profile preview
   ```
5. Download the resulting `.apk` on your Android phone and allow installing from your browser/files app when prompted.

---

## Method 4: Expo Go (Quick Preview)

1. Install **Expo Go** from Google Play.
2. Run:
   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR code from the Expo Go app (phone and computer must be on the same Wi-Fi network).

---

## Android-Specific Behavior & OAuth Sign-In Note

- **Mobile Chrome User-Agent:** On Android, `FilteredWebView` (`src/webview/FilteredWebView.tsx`) sets a Pixel 8 / Chrome 126 Mobile User-Agent (`ANDROID_USER_AGENT`) so mobile sites serve standard mobile layouts.
- **Hardware Back Button:** Pressing Android's hardware/gesture Back button navigates back inside the WebView (`webviewRef.current.goBack()`) when history is available, and returns to the SocialLite home screen when at the root page.
- **OAuth Popups ("Continue with Google" / Apple Sign-In):** Android WebView in SocialLite runs with `setSupportMultipleWindows={false}` and attaches an `onOpenWindow` handler (`handleOpenWindow` in `src/webview/FilteredWebView.tsx`).
  - If a site attempts to open a popup window for OAuth (`accounts.google.com`, `ux_mode=popup`, or `appleid.apple.com/auth/`), SocialLite catches it and displays an alert recommending **email/username and password sign-in** on that platform instead.
  - Non-OAuth `target="_blank"` links are checked against the navigation guard (`evaluateNavigation`) and opened in the same WebView via `window.location.assign(...)` if allowed.
- **Live Debugging:** In Debug builds (`__DEV__`), `webviewDebuggingEnabled` is enabled automatically, so you can inspect the live DOM via Chrome desktop at `chrome://inspect/#devices`.

---

## Related Docs

- [README.md](../README.md) — Project overview and feature list
- [DEPLOY_IOS.md](./DEPLOY_IOS.md) — Self-deploying to iPhone
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Deep dive into injection, navigation guards, and platform engineering
- [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) — Fixes for build, signing, OAuth, and selector issues
- [SECURITY.md](../SECURITY.md) — Privacy model and local-only data guarantees
