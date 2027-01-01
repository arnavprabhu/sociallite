<div align="center">
  <img src="assets/icon.png" alt="SocialLite logo" width="96" height="96" />
  <h1>SocialLite</h1>
  <p>
    <em>Use Instagram, YouTube, X, and LinkedIn for the people you actually follow — with Reels, Shorts, ads, algorithmic feeds, and infinite scroll stripped out.</em>
  </p>
  <p>
    <a href="https://github.com/arnavprabhu/sociallite/actions/workflows/ci.yml">
      <img src="https://github.com/arnavprabhu/sociallite/actions/workflows/ci.yml/badge.svg" alt="CI Status" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Expo-SDK%2058-000020.svg?logo=expo&logoColor=white" alt="Expo SDK 58" />
    <img src="https://img.shields.io/badge/Platform-iOS%20%26%20Android-34C759.svg" alt="iOS & Android" />
    <a href="CHANGELOG.md">
      <img src="https://img.shields.io/badge/Release-v1.0.0-0A84FF.svg" alt="Release v1.0.0" />
    </a>
  </p>
</div>

---

## Deploy to Your Phone with an AI Agent (Copy & Paste)

SocialLite is built to be **cloned and self-deployed straight onto your own phone** — App Store distribution isn't practical for client-side WebView filters, and self-signing with your own free Apple ID (or installing over Android USB) takes about 5 minutes.

Paste this single prompt into **Claude Code, Codex, Cursor, Antigravity, T3 Code, Windsurf, or any terminal-capable coding agent**:

```text
Help me build and install SocialLite onto my phone as a standalone Release app.

Follow these steps carefully:

1. Repository setup:
   - If we are not already inside a SocialLite git repo, clone https://github.com/arnavprabhu/sociallite.git and cd into `sociallite`.

2. Ask me ONLY for what you still need (skip asking if I already told you):
   - (a) Whether I am deploying to an iPhone or an Android phone.
   - (b) A short personal handle or name (lowercase letters and numbers only, e.g. `alex`) to generate my globally unique bundle ID (`com.<handle>.sociallite`).

3. Install & configure:
   - Run `npm install` (its postinstall hook automatically patches `react-native-webview` for native iOS Google OAuth popups).
   - Run `npm run setup -- --bundle-id com.<handle>.sociallite` to configure `app.json` with my unique iOS bundle identifier and Android package name.

4. Check prerequisites automatically:
   - Verify `node` and `npm` are installed.
   - On macOS for iPhone: check `brew`, `xcodebuild` / Xcode, and `pod` (CocoaPods). If `pod` is missing on macOS, install it with `brew install cocoapods` (do NOT use `gem install cocoapods`). Also check for a connected device.
   - For Android: check that `adb` sees a connected USB-debugging device (or Android SDK / Gradle tooling is available).

5. If I chose iPhone:
   - Make sure my iPhone is plugged in via USB and unlocked (and trusted on this Mac).
   - Run `npx expo prebuild --platform ios --clean`.
   - Build and install a standalone Release build so SocialLite works unplugged without Metro:
     `npx expo run:ios --device --configuration Release`
   - IMPORTANT provisioning fallback: if `xcodebuild` fails with `No profiles for '...' were found` or mentions `-allowProvisioningUpdates`, do this automatically:
     a. Find my connected iPhone's UDID using `xcrun devicectl list devices`.
     b. Run:
        `xcodebuild -workspace ios/SocialLite.xcworkspace -scheme SocialLite -configuration Release -destination "id=<UDID>" -allowProvisioningUpdates -allowProvisioningDeviceRegistration build`
     c. Locate the built `SocialLite.app` in DerivedData (Release-iphoneos) and install it onto my iPhone with:
        `xcrun devicectl device install app --device <UDID> <path-to-SocialLite.app>`
   - Remind me to enable Developer Mode on my iPhone if prompted, and to trust my personal developer certificate under Settings -> General -> VPN & Device Management before opening the app.

6. If I chose Android:
   - Confirm USB debugging is enabled on my phone.
   - Run `npx expo prebuild --platform android --clean && npx expo run:android --variant release` to install a standalone Release build directly (or if I prefer a sideloadable APK, run `cd android && ./gradlew assembleRelease` and show me the APK path).

7. Finish up:
   - Verify the installation succeeded.
   - Tell me I can unplug my phone, open SocialLite, and sign in directly on each site (Instagram, YouTube, X, LinkedIn).
```

---

## Manual Quick Start

Prefer running the commands yourself? Here is the 4-step summary:

```sh
# 1. Clone and install (auto-patches react-native-webview for iOS OAuth popups)
git clone https://github.com/arnavprabhu/sociallite.git
cd sociallite
npm install

# 2. Set your own unique bundle ID / package name in app.json (replace "alex" with your handle)
npm run setup -- --bundle-id com.alex.sociallite

# 3. Prebuild native project & install a standalone Release build
# iPhone (plugged in via USB):
npx expo prebuild --platform ios --clean
npx expo run:ios --device --configuration Release

# Android (USB debugging enabled):
npx expo prebuild --platform android --clean
npx expo run:android --variant release
```

Want to preview quickly first? Run `npx expo start` and open it in **Expo Go** (note: Expo Go does not include the native iOS OAuth popup patch and requires Metro to stay running).

- **Full iPhone guide** (free Apple ID, provisioning profiles, 7-day re-signing): [docs/DEPLOY_IOS.md](docs/DEPLOY_IOS.md)
- **Full Android guide** (USB Release install, standalone APK, Expo Go): [docs/DEPLOY_ANDROID.md](docs/DEPLOY_ANDROID.md)
- **Stuck on a build or sign-in issue?** See [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)

---

## Highlights — What You Get

- **4 live-verified platforms**: Instagram, YouTube, X, and LinkedIn in one distraction-free launcher.
- **Friends & subscriptions first**: Strips Reels, Shorts, Explore grids, For You feeds, Suggested posts, Promoted ads, and "Open in App" hijacks — while preserving DMs (including individual reels sent in Instagram DMs), profiles, notifications, account search, and posting.
- **No endless scroll**: Stops Instagram home feeds cleanly at *"You're all caught up"* and halts YouTube Home continuation loops so feeds actually end.
- **Native feel, dark mode by default**: Native iOS-style grouped settings sheets, dark mode enabled out of the box (with a one-tap light/dark switch), and instant toggle updates pushed via `postMessage` with no page reload.
- **Native iOS OAuth popups**: An automatic `postinstall` patch adds real child `WKWebView` popup support with `window.opener` preserved so **"Continue with Google"** works cleanly on iOS.
- **Built-in Debug Overlay**: Flip one switch to outline every hidden node with its rule ID and live hidden count, making it easy to inspect or update selectors when a site changes markup.
- **100% Private & Local**: Zero servers, zero analytics, zero credential harvesting. You log in directly on each site inside your phone's OS WebView, and cookies/sessions never leave your device.

---

## Toggle & Verification Matrix

Every filter can be toggled per platform in real time. Settings persist locally on your device under `@sociallite/settings/v1`.

**Verification key:** `Live ✓` = verified on live mobile websites in the iOS Simulator · `Fixture ✓` = verified by running the actual injected JavaScript against DOM fixtures in `jsdom` (`npm test`) · `Route ✓` = verified by native route-policy unit tests.

### Instagram (13 toggles + Favorites list)

| Toggle | Default | What it does | Verification |
| --- | :---: | --- | --- |
| **Block Reels** | **ON** | Removes the Reels tab (re-balancing the 4 remaining nav icons), hides feed reels, and blocks `/reels/` routes while still allowing single reels opened from a DM | Live + Fixture + Route ✓ |
| **Block Post Search** | **ON** | Blocks the Explore post grid and hides post results while keeping `/explore/search/` account search accessible | Live + Fixture + Route ✓ |
| **Hide reposts** `Beta` | OFF | Hides posts marked as reposted | Fixture ✓ |
| **Hide AI-labelled posts** `Beta` | OFF | Hides posts labelled *AI content*, *AI info*, *Made with AI*, or *AI-generated* | Fixture ✓ |
| **Favorites** `New` | OFF | Home feed shows only accounts in your local **Favorites** username list (entered manually, with or without `@`) | Live + Fixture ✓ |
| **Hide single-video posts** | OFF | Hides home-feed posts containing a single video while preserving multi-slide carousels | Live + Fixture ✓ |
| **Block Ads** | **ON** | Hides posts marked *Ad*, *Sponsored*, *Paid partnership*, `/ads/ig_redirect/` links, and obfuscated sponsored labels | Live + Fixture ✓ |
| **Block Suggested Posts** | **ON** | Hides suggested posts and stops the home feed at *"You're all caught up"* | Live + Fixture ✓ |
| **Block story ads** | **ON** | Hides story items explicitly marked as sponsored or Ad | Fixture ✓ |
| **Hide comments** | OFF | Hides comment links, buttons, and lists without affecting carousels | Live + Fixture ✓ |
| **Hide stories** | OFF | Collapses the home stories tray and blocks `/stories/` routes | Live + Fixture + Route ✓ |
| **Hide saved posts** | OFF | Hides the Saved tab/navigation item and blocks `/saved/` routes | Live + Fixture + Route ✓ |
| **Hide feed** | OFF | Hides the home feed completely while keeping DMs, profiles, and posting available | Live + Fixture + DM-scope ✓ |

### YouTube (5 toggles)

| Toggle | Default | What it does | Verification |
| --- | :---: | --- | --- |
| **Block Shorts** | **ON** | Hides Shorts shelves, Shorts cards in Home/Search/Watch, the Shorts tab, and blocks `/shorts/` routes | Live + Fixture + Route ✓ |
| **Hide home recommendations** | **ON** | Hides the home recommendation grid, filter chips, and continuation loops while keeping Subscriptions and Search | Live + Fixture + Route ✓ |
| **Block autoplay-next** | **ON** | Disables autoplay attributes/toggles and suppresses the site's `ended`-to-next handler | Live + Fixture ✓ |
| **Hide end-screen suggestions** | **ON** | Hides *Up next*, related-video items, and end-screen overlays while preserving comments | Live + Fixture ✓ |
| **Block ads** | **ON** | Hides YouTube ad slots and promoted video renderers | Fixture ✓ |

### X (4 toggles)

| Toggle | Default | What it does | Verification |
| --- | :---: | --- | --- |
| **Hide For You** | **ON** | Hides the *For You* tab and automatically selects *Following* on home | Live + Fixture ✓ |
| **Hide trends** | **ON** | Hides *Trending*, *Today's news*, and Explore trend modules while keeping Search | Live + Fixture ✓ |
| **Hide Who to follow** | **ON** | Hides *Who to follow* recommendation modules | Live + Fixture ✓ |
| **Block promoted posts** | **ON** | Hides posts marked *Ad* or *Promoted* | Live + Fixture ✓ |

### LinkedIn (3 toggles)

| Toggle | Default | What it does | Verification |
| --- | :---: | --- | --- |
| **Block promoted posts** | **ON** | Collapses full feed cards marked *Promoted* or *Sponsored* | Live + Fixture ✓ |
| **Block suggested posts** | **ON** | Hides *Suggested for you*, *Recommended for you*, and *Add to your feed* cards | Live + Fixture ✓ |
| **Hide People you may know** | **ON** | Hides *People you may know* and suggestion modules on Feed and My Network | Live + Fixture ✓ |

### Global (2 toggles)

| Toggle | Default | What it does | Verification |
| --- | :---: | --- | --- |
| **Dark mode** | **ON** | Applies SocialLite's dark chrome and native grouped sheet palette across the app | Live + Fixture ✓ |
| **Debug overlay** | OFF | Temporarily reveals SocialLite-hidden nodes with a red outline, rule ID tag, and hidden counter for selector diagnostics | Live + Fixture ✓ |

---

## Documentation Map

| Guide | What's inside |
| --- | --- |
| [docs/DEPLOY_IOS.md](docs/DEPLOY_IOS.md) | Step-by-step iPhone standalone Release build, free Apple ID signing, Xcode provisioning fixes, and 7-day re-signing |
| [docs/DEPLOY_ANDROID.md](docs/DEPLOY_ANDROID.md) | Android USB Release install, building a sideloadable APK, and running in Expo Go |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | App structure, WebView injection lifecycle, route guards, `postMessage` sync, and the iOS popup patch |
| [docs/SELECTORS.md](docs/SELECTORS.md) | How filtering rules work and how to inspect, update, and test selectors when a site changes its DOM |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Solutions for common CocoaPods, Xcode provisioning, Developer Mode, OAuth, and WebView issues |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Local development setup, running `npm test` / `npm run typecheck`, and PR guidelines |
| [SECURITY.md](SECURITY.md) | Security model, WebView isolation boundaries, and responsible disclosure |
| [CHANGELOG.md](CHANGELOG.md) | Release history starting with `v1.0.0` |
| [LICENSE](LICENSE) | MIT License |

---

## Known Limitations & Privacy

### Privacy
SocialLite has **no backend, no cloud sync, no analytics, and no telemetry**. It never reads, stores, or transmits your usernames, passwords, cookies, or tokens. Every login happens directly on the official HTTPS mobile site inside your operating system's WebView (`WKWebView` on iOS, `WebView` on Android), and only your filter preferences (plus any manual Instagram Favorites usernames) are saved locally via `AsyncStorage`.

### Limitations
- **Live DOM drift**: Social platforms regularly change markup, labels, and routes. Rules prefer semantic signals (`href`, `aria-label`, `role`, visible text) over generated class names, and the built-in **Debug overlay** makes diagnosing drift straightforward — see [docs/SELECTORS.md](docs/SELECTORS.md).
- **Free Apple ID 7-day re-signing (iOS)**: Apple's free Personal Team signing expires after 7 days; re-running the Release deploy command refreshes the app while preserving your logins and settings. (A paid Apple Developer Program account extends signing to 1 year.)
- **Android OAuth popups**: The automatic `postinstall` child-`WKWebView` popup patch applies to iOS (`react-native-webview` on Apple platforms). On Android, third-party popup OAuth flows (like "Continue with Google") may fall back to in-page email/password sign-in depending on the provider.
- **Mobile-web parity**: SocialLite wraps each platform's mobile website, not its native app. Consent screens, 2FA prompts, CAPTCHAs, or features that a site restricts to its native app cannot be overridden.
- **Heuristic feed-end, autoplay, and DM-reel guards**: Stopping infinite feeds (`IntersectionObserver` / caught-up markers), suppressing YouTube's `ended`-to-next handler, and allowing single reels opened from `/direct/` threads rely on site DOM/routing behavior and can occasionally be bypassed by site updates or custom loaders.
- **Manual Instagram Favorites**: SocialLite never scrapes your following list; usernames for **Favorites** mode are entered locally by hand.
