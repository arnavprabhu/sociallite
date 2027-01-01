# Deploying SocialLite to iPhone (iOS)

This guide walks you through building and installing SocialLite onto your own iPhone from a Mac. Once installed as a Release build, SocialLite runs **100% standalone and offline**—no Metro bundler, no Mac required on the same Wi-Fi, and full native support for "Continue with Google" / Apple OAuth popups.

> **Looking for Android instead?** See [DEPLOY_ANDROID.md](./DEPLOY_ANDROID.md).  
> **Hit a build or signing error?** Jump to [TROUBLESHOOTING.md](./TROUBLESHOOTING.md).

---

## Choose Your Deployment Method

| Method | Best For | Works Unplugged / Offline? | Native iOS OAuth Popups ("Continue with Google") | Apple Account Needed | Expiration |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **Standalone Release Build via Xcode (Recommended)** | Daily personal use on your iPhone | **Yes** | **Yes** (uses patched `RNCWebViewImpl.m`) | Free Apple ID or Paid Developer ($99/yr) | **7 days** (free Apple ID) / **1 year** (paid) |
| **Expo Go** | Quick 2-minute preview without Xcode | No (needs Mac + Metro on same Wi-Fi) | **No** (use email/username + password sign-in on X) | None | N/A |
| **iOS Simulator** | Testing selectors & UI on Mac without an iPhone | N/A (runs on Mac) | **Yes** | None | Never |

---

## Prerequisites (Standalone iPhone Install)

1. **A Mac running macOS** with **Xcode** installed from the Mac App Store.
   - Launch Xcode at least once to finish installing iOS platform components.
   - Sign in with your Apple ID in **Xcode → Settings → Accounts** (click **+** → **Apple ID**). A free personal Apple ID is completely fine.
2. **Node.js 20+** (`node -v` to check).
3. **Homebrew & CocoaPods**:
   ```bash
   brew install cocoapods
   ```
   > **Why Homebrew instead of `gem install cocoapods`?** Stock macOS ships with an older system Ruby whose native extensions frequently fail during `gem install cocoapods` (see [TROUBLESHOOTING.md](./TROUBLESHOOTING.md#4-cocoapods-ruby-gem-install-failure-macos)). Homebrew installs a self-contained CocoaPods binary cleanly.
4. **An iPhone connected via USB** (or paired over local network after initial USB trust):
   - Unlock the iPhone and tap **Trust** when prompted to trust your Mac.
   - Enable **Developer Mode** on your iPhone:
     **Settings → Privacy & Security → Developer Mode → On**, then restart the iPhone and confirm.

---

## Step-by-Step: Standalone Release Build on Your iPhone

### 1. Clone and install dependencies

```bash
git clone https://github.com/<owner>/sociallite.git
cd sociallite
npm install
```

During `npm install`, the `postinstall` script (`scripts/patch-webview-popups.js`) automatically patches `node_modules/react-native-webview/apple/RNCWebViewImpl.m` so iOS `WKWebView` supports native OAuth popup windows (`window.opener` + `webViewDidClose:`). You should see:

```text
[patch-webview-popups] Patched RNCWebViewImpl.m with native iOS OAuth popup WKWebView support
```

### 2. Set your own unique Bundle Identifier

Apple requires every iOS Bundle Identifier to be **globally unique across all Apple Developer accounts and personal teams**. If you leave the repository's default `ios.bundleIdentifier` in `app.json`, Xcode will fail to register a provisioning profile for your Apple ID.

Run the setup script to configure a unique reverse-DNS Bundle ID (and matching Android package name):

```bash
npm run setup
```

Or pass your Bundle ID directly:

```bash
npm run setup -- --bundle-id com.<yourname>.sociallite
```

Replace `<yourname>` with something unique to you (lowercase letters, digits, and dots, e.g., `com.alexsmith.sociallite`).

> You can also run `npm run doctor` to verify your Node, CocoaPods, Xcode, and Bundle ID setup before building.

### 3. Prebuild the native iOS project

Generate a clean native `ios/` Xcode workspace from `app.json` and install CocoaPods:

```bash
npx expo prebuild --platform ios --clean
```

This creates `ios/SocialLite.xcworkspace` and links the patched `react-native-webview` native module.

### 4. Build and install the Release app onto your iPhone

Make sure your iPhone is unlocked and connected via USB, then run:

```bash
npx expo run:ios --device --configuration Release
```

Choose your iPhone from the interactive device prompt. Using `--configuration Release` embeds the JavaScript bundle directly inside the `.app` binary so SocialLite works completely unplugged from your Mac.

### 5. If Automatic Provisioning Fails (`-allowProvisioningUpdates`)

On a brand-new Bundle ID or a newly connected iPhone, `expo run:ios` sometimes invokes `xcodebuild` without automatic provisioning flags and fails with:

```text
error: No profiles for 'com.<yourname>.sociallite' were found: Xcode couldn't find any iOS App Development provisioning profiles matching 'com.<yourname>.sociallite'. Automatic signing is disabled and unable to generate a profile. To enable automatic signing, pass -allowProvisioningUpdates to xcodebuild.
```

Fix it in three commands:

1. **Find your iPhone's UDID:**
   ```bash
   xcrun devicectl list devices
   ```
   Copy the **Identifier** (UDID) for your connected iPhone (or the Xcode device UDID shown in Xcode → Window → Devices and Simulators).

2. **Build with automatic provisioning and device registration enabled:**
   ```bash
   xcodebuild \
     -workspace ios/SocialLite.xcworkspace \
     -scheme SocialLite \
     -configuration Release \
     -destination 'id=<UDID>' \
     -allowProvisioningUpdates \
     -allowProvisioningDeviceRegistration \
     build
   ```
   > **Tip:** If Xcode asks which Development Team to use, open `ios/SocialLite.xcworkspace` once in Xcode, select the **SocialLite** target → **Signing & Capabilities**, check **Automatically manage signing**, and select your Apple ID under **Team**. Then re-run the `xcodebuild` command above (or press **⌘R** in Xcode after setting the scheme's Build Configuration to **Release** under **Product → Scheme → Edit Scheme → Run → Build Configuration**).

3. **Install the built `.app` onto your iPhone:**
   Locate the built `SocialLite.app` in DerivedData and install it with `devicectl`:
   ```bash
   APP_PATH=$(find ~/Library/Developer/Xcode/DerivedData/SocialLite-*/Build/Products/Release-iphoneos -name "SocialLite.app" -maxdepth 1 | head -n 1)
   xcrun devicectl device install app --device <UDID> "$APP_PATH"
   ```

### 6. One-Time Developer Trust on Your iPhone

The first time you install an app signed with a personal Apple ID, launching SocialLite (or letting `expo run:ios` launch it) fails with:

- An iOS alert: **"Untrusted Developer"**
- Or a terminal error: `FBSOpenApplicationErrorDomain error 3`

Approve your developer certificate once on your iPhone:

1. Open **Settings** on your iPhone.
2. Go to **General → VPN & Device Management**.
3. Under **Developer App**, tap your Apple ID email.
4. Tap **Trust "<your Apple ID>"** and confirm **Trust**.

Now tap the **SocialLite** icon on your Home Screen—it will open normally.

---

## 7-Day Re-Signing Note (Free Apple ID vs. Paid Developer Account)

- **Free Personal Apple ID:** Apple signs development/sideloaded provisioning profiles for **7 days**. After 7 days, tapping SocialLite will immediately bounce back to the Home Screen.
  - **Your logins, cookies, and settings are preserved.** Simply plug your iPhone back into your Mac and re-run `npx expo run:ios --device --configuration Release` (or the `xcodebuild` + `devicectl` install commands) using the **same Bundle ID**. Do **not** delete the app first—re-installing over the same Bundle ID keeps your WebView cookies and `@sociallite/settings/v1` preferences intact.
- **Paid Apple Developer Program ($99/year):** Provisioning profiles last **1 full year** before needing a re-install.

---

## Alternative 1: Testing in the iOS Simulator (No iPhone Needed)

To run SocialLite in the macOS iOS Simulator with the native OAuth popup patch included:

```bash
npm install
npx expo prebuild --platform ios --clean
npx expo run:ios
```

This builds a Debug build into the Simulator and attaches Metro with live reload (`__DEV__` also enables Safari Web Inspector debugging for the WebView via Safari → Develop → Simulator).

---

## Alternative 2: Fast Preview with Expo Go (No Xcode Required)

If you want to preview SocialLite quickly without installing Xcode:

1. Install **Expo Go** from the iOS App Store.
2. Run:
   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR code with your iPhone's Camera app while on the same Wi-Fi network.

**Expo Go Limitations:**
- Requires Metro running on your computer over the same network.
- Uses Expo Go's precompiled binary, so the native `RNCWebViewImpl.m` OAuth popup patch is **not** active. On sites like X, sign in with your **email/username and password** instead of "Continue with Google".

---

## Related Docs

- [README.md](../README.md) — Project overview and feature list
- [DEPLOY_ANDROID.md](./DEPLOY_ANDROID.md) — Self-deploying to Android phones
- [ARCHITECTURE.md](./ARCHITECTURE.md) — How injection, navigation guards, and native iOS OAuth popups work
- [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) — Fixes for signing, CocoaPods, provisioning, and runtime issues
- [SECURITY.md](../SECURITY.md) — Privacy model and local-only data guarantees
