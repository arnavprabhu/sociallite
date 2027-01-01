# Troubleshooting Cookbook

A symptom-first reference for real-world build, signing, installation, and runtime issues when self-deploying SocialLite.

---

## 1. Bundle Identifier Already Taken (iOS)

### Exact Error
```text
Failed Registering Bundle Identifier: The app identifier "com.sociallite.app" cannot be registered to your development team because it is not available. Change your bundle identifier to a unique string to try again.
```

### Why It Happens
Apple requires every iOS Bundle Identifier to be **globally unique** across all Apple Developer accounts and personal teams. The default placeholder or a common identifier is already registered by another team.

### Fix
1. Pick your own reverse-DNS Bundle ID (replace `<yourhandle>` with your own lowercase handle) and update `app.json`:
   ```bash
   npm run setup -- --bundle-id com.<yourhandle>.sociallite
   ```
2. Regenerate the native iOS project so Xcode picks up the new identifier:
   ```bash
   npx expo prebuild --platform ios --clean
   ```
3. Re-run the install command (see [DEPLOY_IOS.md](./DEPLOY_IOS.md)).

---

## 2. Provisioning Profile / Automatic Signing Error (`-allowProvisioningUpdates`)

### Exact Error
```text
error: No profiles for 'com.<yourname>.sociallite' were found: Xcode couldn't find any iOS App Development provisioning profiles matching 'com.<yourname>.sociallite'. Automatic signing is disabled and unable to generate a profile. To enable automatic signing, pass -allowProvisioningUpdates to xcodebuild.
```

### Why It Happens
`expo run:ios` sometimes invokes `xcodebuild` without `-allowProvisioningUpdates`, so Xcode cannot automatically register your iPhone or create a provisioning profile for a new Bundle ID.

### Fix
1. Make sure you are signed into **Xcode → Settings → Accounts** with your Apple ID.
2. Open `ios/SocialLite.xcworkspace` once in Xcode, select the **SocialLite** target → **Signing & Capabilities**, enable **Automatically manage signing**, and choose your **Team**.
3. Find your iPhone's UDID:
   ```bash
   xcrun devicectl list devices
   ```
4. Build with automatic provisioning and device registration enabled:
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
5. Install the resulting `.app` onto your iPhone:
   ```bash
   APP_PATH=$(find ~/Library/Developer/Xcode/DerivedData/SocialLite-*/Build/Products/Release-iphoneos -name "SocialLite.app" -maxdepth 1 | head -n 1)
   xcrun devicectl device install app --device <UDID> "$APP_PATH"
   ```

---

## 3. Untrusted Developer / SpringBoard Launch Error (iOS)

### Exact Error
- Terminal output:
  ```text
  FBSOpenApplicationErrorDomain error 3
  ```
  or `The application could not be verified` / `Unable to launch com.<yourname>.sociallite`.
- On iPhone screen:
  ```text
  Untrusted Developer: "Apple Development: <your-email>" has not been trusted on this iPhone.
  ```

### Why It Happens
iOS blocks apps signed by a personal Apple ID from launching until you explicitly approve your certificate in iOS Settings (one-time per device/certificate).

### Fix
On your iPhone:
1. Open **Settings → General → VPN & Device Management**.
2. Under **Developer App**, tap your Apple ID.
3. Tap **Trust "<your Apple ID>"** and confirm **Trust**.
4. Re-open **SocialLite** from your Home Screen.

*(If you also haven't enabled Developer Mode yet, go to **Settings → Privacy & Security → Developer Mode → On** and reboot your iPhone.)*

---

## 4. CocoaPods Ruby Gem Install Failure (macOS)

### Exact Error
```text
gem install cocoapods exited with non-zero code: 1
```
(Often accompanied by `You don't have write permissions for the /Library/Ruby/Gems/... directory` or `ffi` / `activesupport` native extension build errors on macOS system Ruby.)

### Why It Happens
macOS ships with an outdated system Ruby locked down by SIP. Installing CocoaPods via `gem install` against system Ruby routinely fails.

### Fix
Install CocoaPods via Homebrew instead:
```bash
brew install cocoapods
```
Verify with:
```bash
pod --version
```
Then re-run:
```bash
npx expo prebuild --platform ios --clean
```

---

## 5. App Says "No script URL provided" or Requires Mac Wi-Fi When Unplugged

### Exact Error
Red error screen on launch after unplugging your phone or stopping Metro:
```text
No script URL provided. Make sure the packager is running or you have embedded a JS bundle in your application bundle.
```
Or: `Could not connect to development server.`

### Why It Happens
You installed a **Debug** build (`npx expo run:ios --device` or `npx expo run:android`), which fetches JavaScript live from Metro over Wi-Fi instead of bundling it inside the app.

### Fix
Build and install a **Release** build so the JS bundle is embedded in the binary:
- **iPhone:**
  ```bash
  npx expo run:ios --device --configuration Release
  ```
- **Android:**
  ```bash
  npx expo run:android --variant release
  ```

---

## 6. Free Apple ID App Stops Opening After 7 Days

### Symptom
SocialLite immediately crashes back to the iOS Home Screen when tapped (about a week after you installed it), or shows *"SocialLite is no longer available"*.

### Why It Happens
Apps signed with a **free personal Apple ID** have provisioning profiles that expire every **7 days**. (A paid $99/year Apple Developer account lasts 1 year.)

### Fix
1. **Do NOT delete SocialLite from your iPhone**—deleting removes your WebView login cookies and saved settings.
2. Plug your iPhone into your Mac and re-install using the **same Bundle ID**:
   ```bash
   npx expo run:ios --device --configuration Release
   ```
   (Or run the `xcodebuild` + `xcrun devicectl device install app` steps from [DEPLOY_IOS.md](./DEPLOY_IOS.md#5-if-automatic-provisioning-fails--allowprovisioningupdates).)
3. All your logins, cookies, and `@sociallite/settings/v1` preferences remain intact.

---

## 7. "Continue with Google" / OAuth Popup Stuck or Shows Alert

### Symptoms
- **On iOS (Expo Go):** Tapping *"Continue with Google"* on X or LinkedIn either stalls on a blank page or doesn't redirect back.
- **On iOS (Standalone build):** Popup doesn't open in a child sheet with a Cancel bar.
- **On Android:** SocialLite displays an alert: *"Use Email or Username Sign-In — Popup sign-in (like Continue with Google) requires a browser popup window that embedded WebViews don't support."*

### Why It Happens & Fixes
- **iOS + Expo Go:** Expo Go cannot load SocialLite's native Objective-C patch (`scripts/patch-webview-popups.js` → `RNCWebViewImpl.m`). Either build a **Standalone Release build via Xcode** (see [DEPLOY_IOS.md](./DEPLOY_IOS.md)) or sign in using your email/username and password.
- **iOS + Standalone build where patch wasn't applied:** Verify `scripts/patch-webview-popups.js` patched `react-native-webview`:
  ```bash
  grep -n "sociallitePopupWebView" node_modules/react-native-webview/apple/RNCWebViewImpl.m
  ```
  If nothing is returned, re-run:
  ```bash
  npm install
  npx expo prebuild --platform ios --clean
  ```
  Then rebuild the iOS app.
- **Android:** Android WebView runs with `setSupportMultipleWindows={false}` and intentionally intercepts OAuth popup URLs with a clear alert. Sign in using your **email/username and password** on that platform—your session stays persisted in cookies afterward.

---

## 8. Site Layout Changed — Ads, Reels Tab, Shorts, or Trends Reappeared

### Symptom
A distraction that SocialLite normally hides suddenly reappears (for example, Instagram's Reels tab or a new ad format, or YouTube Shorts shelf).

### Fix
1. Turn on the **Debug overlay** (Home screen top-right **Debug** toggle, or **Settings → Debug overlay**).
2. Open the platform and check:
   - Does the element have a red outline with a rule-ID label? If not, the site changed its markup or label text.
   - If a legitimate post got falsely outlined, note the red rule-ID badge printed on it.
3. Update the rule in `src/rules/<platform>.ts` (see [SELECTORS.md](./SELECTORS.md) for the full guide and JSDOM test workflow), run `npm test`, and rebuild—or open a **Broken Selector** issue on GitHub with the platform name, URL path, and a screenshot of the Debug overlay.

---

## 9. Blank Screen, Native Crash, or Stuck Loading After Upgrading Packages

### Symptom
After pulling updates or upgrading `expo`, `react-native`, or `react-native-webview`, the app opens to a blank/white screen, throws a native module mismatch error, or fails to compile in Xcode/Gradle.

### Fix
1. Reinstall dependencies (which also re-applies `scripts/patch-webview-popups.js`):
   ```bash
   rm -rf node_modules
   npm install
   ```
2. Run diagnostics and static checks:
   ```bash
   npm run doctor
   npm run typecheck
   npm test
   ```
3. Regenerate the native `ios/` and/or `android/` directories from scratch:
   ```bash
   npx expo prebuild --clean
   ```
4. Rebuild and install onto your device (`--configuration Release` on iOS or `--variant release` on Android).

---

## Related Docs

- [DEPLOY_IOS.md](./DEPLOY_IOS.md) — Step-by-step iPhone deployment
- [DEPLOY_ANDROID.md](./DEPLOY_ANDROID.md) — Step-by-step Android deployment
- [ARCHITECTURE.md](./ARCHITECTURE.md) — How WebView injection, navigation guards, and OAuth popups work
- [SELECTORS.md](./SELECTORS.md) — Fixing broken selectors and writing JSDOM tests
- [CONTRIBUTING.md](../CONTRIBUTING.md) — Reporting issues and submitting fixes
- [SECURITY.md](../SECURITY.md) — Privacy and security model
