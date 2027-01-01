# SocialLite Architecture

SocialLite is a thin, local-only React Native (Expo) wrapper around the real mobile websites of Instagram, YouTube, X, and LinkedIn. Instead of re-implementing social APIs or routing traffic through third-party proxies, SocialLite runs each site inside a standard WebView and layers **route guards**, **pre-paint CSS**, **pass-tagged DOM filtering**, and **native iOS OAuth popup support** directly on top of the mobile web experience.

---

## High-Level Component & Data-Flow Diagram

```text
+-----------------------------------------------------------------------------+
|                                  App.tsx                                    |
|  - Loads/saves AppSettings in AsyncStorage ('@sociallite/settings/v1')      |
|  - Normalizes persisted settings against defaults (src/settings.ts)         |
|  - Holds activePlatform, settingsPlatform, darkMode, debugOverlay state     |
+---------------------+-------------------------------+-----------------------+
                      |                               |
          (no active platform)               (activePlatform set)
                      |                               |
                      v                               v
     +--------------------------------+   +-----------------------------------+
     |        HomeScreen.tsx          |   |       FilteredWebView.tsx         |
     |  - Renders PLATFORMS grid      |   |  - Persistent mobile WebView      |
     |  - Per-platform ON/OFF badges  |   |  - Top bar (Back / Settings)      |
     |  - Global Dark Mode & Debug    |   |  - NavigationGuardState ref       |
     +----------------+---------------+   +---+-------------+-------------+---+
                      |                       |             |             |
          (tap gear / long press)             |             |             |
                      v                       |             |             |
     +--------------------------------+       |             |             |
     |       SettingsSheet.tsx        |       |             |             |
     |  - Platform Blocking/Settings  |       |             |             |
     |  - Instagram Favorites editor  |       |             |             |
     |  - Updates App.tsx live        |       |             |             |
     +--------------------------------+       |             |             |
                                              |             |             |
     +----------------------------------------+             |             +-----------------------+
     |                                                      |                                     |
     v                                                      v                                     v
+---------------------------+              +-------------------------------+         +-------------------------+
|    src/navigation.ts      |              |   src/webview/injection.ts    |         |     src/rules/*.ts      |
|  - evaluateNavigation()   |              |  - createInjectionSource()    |         |  - instagram.ts         |
|  - shouldBlockNavigation()|              |  - Pre-paint CSS + styles     |         |  - youtube.ts           |
|  - isBlockedScheme()      |              |  - Pass-tagged DOM sweep      |         |  - x.ts                 |
|  - isAppStoreUrl()        |              |  - 25ms debounced Observer    |         |  - linkedin.ts          |
|  - Stateful DM reel allow |              |  - Scoped IntersectionObserver|         |  (registered in         |
+---------------------------+              |  - History & click guards     |         |   src/platforms.ts)     |
                                           +---------------+---------------+         +-------------------------+
                                                           ^
                                                           | postMessage bridge (no page reload!)
                                                           |  Native -> Web: { type: 'sociallite:settings', ... }
                                                           |  Web -> Native: { type: 'sociallite:route', url }
                                                           v
                                           +-------------------------------+
                                           |    react-native-webview       |
                                           |  iOS: RNCWebViewImpl.m        |
                                           |  (patched by scripts/         |
                                           |   patch-webview-popups.js     |
                                           |   for native OAuth WKWebView) |
                                           +-------------------------------+
```

---

## WebView Setup & Session Persistence

`src/webview/FilteredWebView.tsx` configures `react-native-webview` so sessions behave like a normal mobile browser and stay signed in across app restarts:

- **Cookie & Storage Persistence:** `sharedCookiesEnabled`, `thirdPartyCookiesEnabled`, `domStorageEnabled`, `cacheEnabled`, and `incognito={false}` keep login cookies, `localStorage`, and IndexedDB intact across sessions.
- **Mobile User-Agent:**
  - **iOS:** Uses `platform.userAgent` (iPhone iOS 17 Mobile Safari UA string defined on each `PlatformDefinition`).
  - **Android:** Uses `ANDROID_USER_AGENT` (Pixel 8 / Android 14 / Chrome 126 Mobile UA string) in `src/webview/FilteredWebView.tsx`.
- **Media & Debugging:** `allowsInlineMediaPlayback` keeps videos inline instead of forcing fullscreen playback; `javaScriptCanOpenWindowsAutomatically` enables OAuth popups; `webviewDebuggingEnabled={__DEV__}` turns on Safari Web Inspector / Chrome DevTools automatically in Debug builds.
- **Zero Telemetry:** No analytics SDKs, no remote config fetches, and no external servers. Every rule and preference stays on-device.

---

## Injection Lifecycle (`src/webview/injection.ts`)

`createInjectionSource(platform, settings, debugOverlay)` serializes the active platform's rules, routes, settings, and debug flag into a self-contained IIFE passed to `injectedJavaScriptBeforeContentLoaded`. It requires no external network fetches or bundle imports inside the page.

### 1. Pre-Content Execution & Synchronous Pre-Hide
Because the script runs **before** the site's own scripts execute:
- It wraps `window.IntersectionObserver`, `window.history.pushState`, and `window.history.replaceState` before SPA frameworks (React, Polymer/YouTube, etc.) cache references to them.
- It registers capture-phase listeners for `click`, `ended`, and `scroll`.
- **YouTube Home Pre-Hide:** Immediately sets `html[data-sociallite-yt-home-hidden="true"]` when on YouTube Home with `hideHomeRecommendations` enabled (and debug overlay off). Combined with the injected `<style id="sociallite-injected-style">` rule, `ytm-rich-grid-renderer`, `ytm-continuation-item-renderer`, and `ytm-feed-filter-chip-bar-renderer` are hidden via CSS before first paint, preventing both visual flicker and infinite continuation-spinner loops.

### 2. Pass-Tagged DOM Sweep (Zero Flicker on Re-Renders)
Naively unhiding everything and re-hiding on every DOM mutation causes visible flashing on fast-mutating React feeds. SocialLite avoids this with a **pass-tagged sweep**:

1. Every `applyRules()` call increments `state.passId` and derives `passTag = String(state.passId)`.
2. When a rule matches an element, `hideElement(element, ruleId, passTag)`:
   - Saves the element's original inline `display` value and CSS priority once (`data-sociallite-original-display`, `data-sociallite-original-display-priority`).
   - Stamps `data-sociallite-hidden="<ruleId>"` and `data-sociallite-pass="<passTag>"`.
   - Sets `display: none !important` (unless Debug overlay is active, in which case it restores display and sets `data-sociallite-debug-hidden="true"` so the element shows a red outline and rule-ID badge).
3. After all rules and app-upsell suppression complete, `restoreStaleHidden(passTag)` finds every `[data-sociallite-hidden]` element whose `data-sociallite-pass` does **not** equal the current `passTag` and cleanly restores its original `display` and removes all `data-sociallite-*` attributes.

Elements that remain hidden across passes are never unhidden—producing zero flicker while still immediately restoring elements the instant a user turns a toggle off.

### 3. Rule Execution Order in `applyRules()`
Each pass executes deterministically in this order:
1. Standard selector/text rules (`mode` omitted, `'hide'`, or `'hide-feed'`) and smart `'ad-detect'` rules.
2. `'default-tab'` rules (e.g., X switching from `For you` to `Following`).
3. `'favorites-only'` rules (Instagram Favorites feed allowlist).
4. `'end-feed'` rules (Instagram caught-up marker + trailing-sibling hiding).
5. `'infinite-scroll'` rules.
6. `suppressAppUpsells(passTag)` (auto-dismisses & hides "Use the app" modals and sticky banners while never touching login/2FA/composer dialogs or `isSiteChrome` headers/navbars).
7. `restoreStaleHidden(passTag)` (restores elements no longer matched).
8. `updateRebalance()` (Instagram 4-icon flex-bar rebalancing).
9. `applyAutoplay()` (clears `<video autoplay>` and switches YouTube's autonav toggle off once).
10. `updateDebugOverlay()` (updates the floating counter badge if enabled).
11. `notifyRoute()` (posts `sociallite:route` to native if `window.location.href` changed).

### 4. 25ms Debounced `MutationObserver` & Scroll Rescan
- A `MutationObserver` watches `document` for `childList`, `subtree`, `characterData`, and `attributes` (`['href', 'aria-label', 'class', 'role']`).
- Mutations originating strictly inside `#sociallite-debug-overlay` are ignored to prevent self-triggering loops.
- All other mutations call `schedule()`, which coalesces bursts into a single `applyRules()` run every **25ms**.
- A capture-phase `scroll` listener also schedules a rescan at most every **180ms** to catch virtualized list recycling as the user scrolls.

---

## Navigation Guard State Machine (`src/navigation.ts`)

Blocking distractions purely via CSS/DOM hiding isn't enough—SPA transitions, deep links, and URL redirects can still land users on `/reels/`, `/shorts/`, or the App Store. SocialLite enforces route rules at **two layers**:
- **Native WebView layer** (`src/navigation.ts` called from `FilteredWebView.tsx` in `onShouldStartLoadWithRequest`, `onNavigationStateChange`, `onLoad`, `onMessage`, and `onOpenWindow`).
- **In-page JS layer** (`src/webview/injection.ts` wrapping `click`, `history.pushState`, `history.replaceState`, and `popstate`).

### Scheme & App Store Blocking
`shouldBlockNavigation()` always blocks:
1. **Custom native-app schemes** via `isBlockedScheme()`: anything other than `https:`, `http:`, `about:`, `data:`, and `blob:` (such as `instagram://`, `youtube://`, `intent://`, `itms-apps://`, `market://`). This prevents mobile websites from hijacking the WebView into opening the native app or App Store.
2. **App Store web domains** via `isAppStoreUrl()`: `apps.apple.com`, `itunes.apple.com`, `play.google.com`, and `market.android.com`.

### Route Rule Evaluation & Fallback
For same-site URLs (normalized to strip `www.`, `m.`, `mobile.`, and `web.`), `shouldBlockNavigation()` checks each `RouteRule` in `platform.routes`. If the rule's `setting` is enabled and `new RegExp(rule.pattern)` matches `target.pathname`, navigation is blocked.
- In `onShouldStartLoadWithRequest`, returning `false` cancels the request before it starts.
- In `onNavigationStateChange` (which catches SPA/redirect transitions that bypass `onShouldStartLoadWithRequest`), `FilteredWebView` calls `stopLoading()` and `window.location.replace(decision.fallbackUrl)`.

### Instagram's Stateful DM Single-Reel Exemption
Friends often share an individual reel inside an Instagram DM (`/direct/t/...`). SocialLite allows watching **that one shared reel** without unlocking the Reels feed or letting you swipe into other reels.

Because a single tap in a WebView fires multiple lifecycle callbacks (`onShouldStartLoadWithRequest` → `onNavigationStateChange` on load start → `onNavigationStateChange` on load finish, sometimes with `?igsh=...` query redirects), stateless URL checks would accidentally self-block on the second callback once `currentUrl` becomes `/reel/<id>/`.

`NavigationGuardState` (`{ currentUrl, allowedDmReelPath }`) solves this cleanly via `evaluateNavigation(..., commitUrl)`:

```text
  [1] User is in DM thread: currentUrl = /direct/t/123/, allowedDmReelPath = null
         │
         │ Tap shared reel (/reel/abc123/)
         ▼
  [2] onShouldStartLoadWithRequest (commitUrl = false)
      - Matches allowDmReel rule & currentPath is /direct/... -> ALLOWED
      - nextState: { currentUrl: /direct/t/123/, allowedDmReelPath: '/reel/abc123' }
         │
         ▼
  [3] onNavigationStateChange / onLoadingStart (commitUrl = true)
      - normalizedTarget === allowedDmReelPath -> ALLOWED (survives URL transition!)
      - nextState: { currentUrl: /reel/abc123/, allowedDmReelPath: '/reel/abc123' }
         │
         ▼
  [4] onNavigationStateChange / onLoadingFinish with ?igsh=xyz (commitUrl = true)
      - normalizedTarget === allowedDmReelPath -> ALLOWED
         │
         ├── Swipe/navigate to /reel/other999/ -> BLOCKED (path mismatch)
         ├── Navigate to /reels/abc123/        -> BLOCKED (plural /reels/ has no allowDmReel)
         └── Navigate back to / or /direct/... (commitUrl = true)
             -> allowedDmReelPath resets to null (re-opening /reel/abc123/ from Home is now BLOCKED)
```

Both `/reel/{id}/` and `/{username}/reel/{id}/` are handled by `SINGLE_REEL_RE` (`^(?:\/[^/]+)?\/reel(?:\/|$)`), and the same state machine is mirrored in `injection.ts` for SPA `pushState` transitions.

---

## Live Settings & Two-Way `postMessage` Bridge

All user settings are stored locally in `AsyncStorage` under `SETTINGS_STORAGE_KEY = '@sociallite/settings/v1'` (`src/settings.ts`). On startup, `normalizeAppSettings()` merges persisted values with `createDefaultAppSettings()` so newly added toggles automatically get sensible defaults and malformed data is safely discarded.

When you flip a toggle in `SettingsSheet` while a platform is open:
1. `App.tsx` updates React state and persists to `AsyncStorage`.
2. `FilteredWebView`'s `useEffect` triggers `postSettings()`, calling `webviewRef.current.postMessage(...)` with a `WebViewSettingsMessage`:
   ```json
   {
     "type": "sociallite:settings",
     "settings": { "blockReels": true, "blockAds": true },
     "debugOverlay": false
   }
   ```
3. Inside the WebView, `receiveMessage()` (registered on both `window` for iOS and `document` for Android) updates `state.settings`, resets `defaultTabAttempts`, and runs `applyRules()` immediately—**zero page reloads**.
4. In the opposite direction, whenever the SPA changes URL (`pushState`, `replaceState`, `popstate`, `hashchange`), `notifyRoute()` sends a `WebViewRouteMessage` (`{ "type": "sociallite:route", "url": "..." }`) to native `handleMessage()` so `navStateRef.current` always stays synchronized with SPA routing.

---

## Native iOS OAuth Popup Patch (`scripts/patch-webview-popups.js`)

Sites like X and LinkedIn use popup-based OAuth flows (`window.open` to `accounts.google.com` or `appleid.apple.com` with `ux_mode=popup`). By default, `react-native-webview` on iOS returns `nil` from `WKUIDelegate`'s `webView:createWebViewWithConfiguration:forNavigationAction:windowFeatures:` and loads the URL into the main WebView—which breaks `window.opener.postMessage` so the sign-in flow stalls or fails.

SocialLite fixes this cleanly at install time via `"postinstall": "node scripts/patch-webview-popups.js"`, which idempotently patches `node_modules/react-native-webview/apple/RNCWebViewImpl.m`:

1. **Detection:** On iOS (`FilteredWebView` passes `onOpenWindow={undefined}` on iOS so the native branch executes), when `navigationAction.targetFrame == nil` and the URL matches OAuth popup patterns (`accounts.google.com`, `appleid.apple.com`, `oauth`, `ux_mode=popup`, `/gsi/`, empty string, or `about:blank`), the delegate intercepts it.
2. **Child `WKWebView` with Live `window.opener`:** It builds a full-screen `UIView` container (`sociallitePopupContainer`) with a 44pt native **Cancel** bar and instantiates a child `WKWebView` (`sociallitePopupWebView`) using WebKit's passed-in `WKWebViewConfiguration` and the parent's `customUserAgent`. Returning this child `WKWebView` to WebKit preserves both the shared `WKWebsiteDataStore` (cookies) and a live JavaScript `window.opener` link back to the parent page.
3. **Automatic Teardown:** Once Google/Apple finishes authentication and calls `window.close()`, `webViewDidClose:` invokes `socialliteClosePopup`, tearing down the overlay and handing the authenticated session straight back to the main WebView.

*(Because this patches Objective-C native code, it works in standalone Xcode / Simulator builds and EAS builds, but cannot run inside Expo Go.)*

---

## Platform-Specific Engineering Highlights

- **Instagram (`src/rules/instagram.ts` + `injection.ts`):**
  - **4-Icon Bottom Nav Rebalancing:** `findNavSlot()` walks up from `a[href="/reels/"]` past single-child React wrappers to find the direct flex-slot child of the bottom bar. Hiding that slot and stamping `data-sociallite-rebalance="true"` on its parent flex container applies `justify-content: space-evenly` + `flex: 1 1 0%` to the remaining 4 icons so there is no awkward empty gap.
  - **Nested `end-feed` + Scoped `IntersectionObserver`:** When `blockSuggestedPosts` sees Instagram's *"You're all caught up"* marker, `applyEndFeed()` walks upward from the marker to `<main>` and hides every following sibling at **every nesting level**, collapses trailing virtualized `padding-bottom` spacers (`data-sociallite-end-collapsed="true"`), and suppresses `IntersectionObserver` callbacks only for elements *below* the marker (keeping lazy-loaded images above the marker working).
  - **Smart Ad Detection (`mode: 'ad-detect'`):** Instagram mobile web frequently wraps feed posts in nested `<div>`s instead of `<article>` and splits `"Sponsored"` across hidden decoy `<span>`s (`display:none`, `opacity:0`, zero-width characters). `visibleTextOf()` strips hidden decoys and zero-width characters, `findPostCard()` heuristically locates the enclosing post card without climbing into the multi-post feed container, and home-only `l.instagram.com` / ad CTA matching avoids false positives on profile bios.
  - **Explore Redirect:** Tapping the magnifying-glass `/explore` tab with `blockPostSearch` enabled intercepts the click and jumps straight to `/explore/search/` (account search only).
- **YouTube (`src/rules/youtube.ts` + `injection.ts`):**
  - **Continuation Loop Prevention:** Hiding `ytm-rich-grid-renderer` alone on Home leaves YouTube's `ytm-continuation-item-renderer` firing `IntersectionObserver` endlessly. SocialLite pairs synchronous `html[data-sociallite-yt-home-hidden="true"]` CSS with `IntersectionObserver` filtering for both Home and Watch Next (`ytm-single-column-watch-next-results-renderer ytm-continuation-item-renderer`).
  - **Autoplay Suppression:** `applyAutoplay()` strips `autoplay` from `<video>` elements, clicks YouTube's autonav toggle off once, and a capture-phase `ended` listener stops YouTube's autoplay-next handler from firing.
- **X (`src/rules/x.ts` + `injection.ts`):**
  - **Doubled-Text `Following` Auto-Selection:** X's mobile tab bar often renders duplicate text nodes inside a tab (`<span>Following</span><span>Following</span>`, producing `"followingfollowing"`). `matchesTabText()` handles both exact and doubled text, and `applyDefaultTab()` clicks `Following` with a 250ms cooldown and up to 8 retries (`defaultTabAttempts`)—while stepping aside immediately if the user manually selects another visible tab (like a custom List).
- **LinkedIn (`src/rules/linkedin.ts`):**
  - **Full-Card `[role="listitem"]` Hiding:** LinkedIn's mobile feed renders posts as `[role="listitem"]` containers rather than `<article>` elements, so `linkedin-promoted`, `linkedin-suggested`, and `linkedin-people` prioritize `[role="listitem"]` in their `container` chain to hide the entire card cleanly without leaving orphaned borders or headers.

---

## Why Expo + React Native WebView Instead of Separate Native SwiftUI + Kotlin Apps?

Building separate SwiftUI (`WKWebView`) and Kotlin (`android.webkit.WebView`) apps would duplicate UI, settings persistence, route guards, and test harnesses across two languages with very little upside—because 90% of SocialLite's core engineering lives inside the shared TypeScript rule definitions (`src/rules/*.ts`), the navigation state machine (`src/navigation.ts`), and the injected browser engine (`src/webview/injection.ts`).

Expo + React Native lets SocialLite:
- Share **100% of the UI, settings schema, navigation guard, injection engine, and JSDOM test suite** across iOS and Android.
- Drop down to native code surgically only where platform WebViews diverge (e.g., `scripts/patch-webview-popups.js` for iOS `WKUIDelegate` popups, and Android's `BackHandler` + `onOpenWindow`).
- Support instant local self-deployment via `expo prebuild` + Xcode / Gradle without requiring contributors to maintain two divergent mobile codebases.

---

## Related Docs

- [SELECTORS.md](./SELECTORS.md) — How to debug broken selectors, write rules, and add new platforms
- [DEPLOY_IOS.md](./DEPLOY_IOS.md) — Deploying standalone iOS builds (with the native OAuth patch)
- [DEPLOY_ANDROID.md](./DEPLOY_ANDROID.md) — Deploying standalone Android builds
- [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) — Diagnosing build, signing, and runtime issues
- [CONTRIBUTING.md](../CONTRIBUTING.md) — Contribution guidelines and PR checklist
