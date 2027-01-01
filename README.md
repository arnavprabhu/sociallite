# SocialLite

SocialLite is an Expo + React Native + TypeScript app for using social mobile websites with the endless/discovery parts removed. It opens the real mobile site in a full-screen WebView, filters it at document start, and keeps login on the real site. No social-media username, password, or token is read or stored by SocialLite; login and session cookies remain with the real site/WebView.

## Run

```sh
npm install
npx expo start
```

Scan the QR code with Expo Go on your iPhone, or press `i` for an iOS simulator. For a custom development build (useful if your Expo Go version does not include a native module):

```sh
npx expo run:ios
# or, on a Mac with Android tooling:
npx expo run:android
```

The app uses `react-native-webview`, AsyncStorage, and local SVG brand marks. The WebView is full screen with no URL bar. Two small app-level floating buttons provide back and settings access.

## Why Expo rather than separate SwiftUI/WKWebView apps?

Expo gives one implementation for iOS and Android, including the same settings store, injection engine, route policy, and UI. SwiftUI + WKWebView would be a good choice for an iOS-only app with deeper native integration, but here it would duplicate most of the work and make cross-platform behavior harder to maintain. The WebView approach still depends on each site's mobile-web implementation; it is not a native-app replacement.

## Architecture

```text
App.tsx
  ├─ HomeScreen: two-column platform grid, ON/OFF badges, debug switch
  ├─ SettingsSheet: grouped native-style settings and info alerts
  └─ FilteredWebView
       ├─ real mobile URL + mobile user agent
       ├─ persistent WebView cookies/DOM storage
       ├─ injected JavaScript before content loaded
       ├─ native navigation guard + injected click guard
       └─ AsyncStorage settings pushed with WebView postMessage

src/rules/<platform>.ts       selectors, text markers, routes, defaults
src/webview/injection.ts      self-contained browser-side filtering engine
src/navigation.ts             pure native route-policy tests
```

### Injection lifecycle

1. `FilteredWebView` loads the platform's real HTTPS mobile URL with a mobile user agent. `sharedCookiesEnabled`, DOM storage, cache, and non-incognito mode preserve the site session.
2. `createInjectionSource` serializes that platform's rules and current settings into a self-contained script. It runs through `injectedJavaScriptBeforeContentLoaded`, before the site's own scripts.
3. The script installs a `MutationObserver` for `childList` and relevant `href`, `aria-label`, `class`, and `role` changes. SPA rendering therefore triggers rules again.
4. Rules hide matching cards/navigation items with `data-sociallite-hidden` using a pass-tagged sweep so unchanged hidden nodes stay hidden without flashing, and only stale nodes are restored when a toggle changes.
5. `onShouldStartLoadWithRequest` blocks configured routes and custom native-app deep-link schemes (`instagram://`, `tiktok://`, `intent://`, `itms-apps://`, etc.) on both platforms. A capturing click listener and `history.pushState`/`replaceState` wrapper also block SPA navigation. Instagram's individual `/reel/` exception is tracked across `onShouldStartLoadWithRequest`, `onLoadingStart`, and `onLoadingFinish` for that specific reel while blocking other reels and `/reels/`.
6. Settings (including dark mode, which defaults to ON) are saved locally under `@sociallite/settings/v1`. Changes are sent with the WebView ref's `postMessage`; the injected listener applies them without reloading the page.
7. Debug mode reveals SocialLite-hidden nodes with their natural CSS display, a red outline, a rule-ID label, reduced opacity, and a fixed count overlay. It is intended for selector troubleshooting and can change layout while enabled.

### Feed-end behavior

With Instagram **Block Suggested Posts** enabled, the injected engine looks for the caught-up markers (`You're all caught up`, `You’re all caught up`, and the past-3-days variants). On the home feed it walks upward from the marker through nested feed wrappers to `<main>`, hides later siblings and loading placeholders at every level, and suppresses intersection-driven loading for nodes at/after the marker while keeping lazy-loading active for posts above it. A near-bottom scroll listener (supporting both viewport and scrollable containers) provides an additional guard. DMs, profiles, notifications, saved posts (when not hidden), and posting routes are not blanket-blocked.

This is necessarily heuristic: a site can use a different marker, a custom scroll container, or a network loader that the WebView script cannot intercept.

## Updating selectors when a site changes

1. Open the platform in SocialLite and enable **Debug** on the home screen or in its settings sheet.
2. Inspect the outlined nodes and the hidden count. The debug overlay intentionally reveals hidden elements so broken selectors can be diagnosed.
3. Edit `src/rules/<platform>.ts`, not the generated bundle. Prefer stable signals:
   - `href` paths such as `/reels/`, `/explore/`, `/shorts/`, `/popular/`;
   - `aria-label` and semantic `role` attributes;
   - visible text such as `Sponsored`, `Suggested for you`, or `Promoted`.
4. Avoid generated class names where possible. If a container is needed, use a semantic `container` selector (`article`, `li`, `section`, or a navigation role) rather than a long generated class string.
5. Add or adjust a route in `routes` when the destination itself should be blocked. Add a `scope: 'home'` rule when DMs/profile content must remain untouched.
6. Run:

   ```sh
   npm test
   npx tsc --noEmit
   ```

   Add a representative DOM fixture to `tests/platformRules.test.ts` for a new selector. The tests execute the actual injected JavaScript in jsdom; they do not prove that the live site currently uses that DOM.

A rule can use `selectors`, `textPatterns`, `container`, `has`, `scope`, and a `mode`. Special modes are `favorites-only`, `hide-feed`, `end-feed`, `infinite-scroll`, `autoplay`, and `default-tab`.

## Toggle inventory and verification

**Status key:** `Fixture ✓` means a representative DOM test passed; `Route ✓` means the pure navigation-policy test passed; `Partial` means only part of the behavior was tested. **No toggle has been verified against an authenticated live site in this environment.** Live verification requires a phone, a real site session, and current site HTML.

| Platform | Toggle | Default | Local verification |
| --- | --- | --- | --- |
| Instagram | Block Reels | ON | Fixture + Route ✓; live not verified |
| Instagram | Block Post Search | ON | Fixture + Route ✓; live not verified |
| Instagram | Hide reposts | OFF | Fixture ✓; live not verified |
| Instagram | Hide AI-labelled posts | OFF | Fixture ✓; live not verified |
| Instagram | Favorites | OFF | Fixture ✓ with manual usernames; live not verified |
| Instagram | Hide single-video posts | OFF | Fixture ✓; live not verified |
| Instagram | Block Ads | ON | Fixture ✓; live not verified |
| Instagram | Block Suggested Posts | ON | Fixture + feed-end ✓; live not verified |
| Instagram | Block story ads | ON | Fixture ✓; live not verified |
| Instagram | Hide comments | OFF | Fixture ✓; live not verified |
| Instagram | Hide stories | OFF | Fixture + Route ✓; live not verified |
| Instagram | Hide saved posts | OFF | Fixture + Route ✓; live not verified |
| Instagram | Hide feed | OFF | Fixture + DM-scope ✓; live not verified |
| YouTube | Block Shorts | ON | Fixture + Route ✓; live not verified |
| YouTube | Hide home recommendations | ON | Fixture + Subscriptions scope ✓; live not verified |
| YouTube | Block autoplay-next | ON | Partial: autoplay attribute fixture ✓; ended-handler/live not verified |
| YouTube | Hide end-screen suggestions | ON | Fixture ✓; live not verified |
| YouTube | Block ads | ON | Fixture ✓; live not verified |
| X | Hide For You | ON | Partial: tab fixture ✓; Following default/live not verified |
| X | Hide trends | ON | Fixture ✓; live not verified |
| X | Hide Who to follow | ON | Fixture ✓; live not verified |
| X | Block promoted posts | ON | Fixture ✓; live not verified |
| TikTok | Hide For You | ON | Partial: tab + Route fixture ✓; Following default/live not verified |
| TikTok | Block endless scroll | ON | Partial: loading-placeholder fixture ✓; observer/live not verified |
| Facebook | Hide Reels/Watch | ON | Fixture + Route ✓; live not verified |
| Facebook | Block suggested posts | ON | Fixture ✓; live not verified |
| Facebook | Hide Marketplace nudges | ON | Fixture ✓; live not verified |
| Facebook | Block sponsored posts | ON | Fixture ✓; live not verified |
| LinkedIn | Block promoted posts | ON | Fixture ✓; live not verified |
| LinkedIn | Block suggested posts | ON | Fixture ✓; live not verified |
| LinkedIn | Hide People you may know | ON | Fixture ✓; live not verified |
| Snapchat | Hide Spotlight | ON | Fixture + Route ✓; live not verified |
| Snapchat | Hide Discover | ON | Fixture + Route ✓; live not verified |
| Reddit | Hide Popular/All | ON | Fixture + Route ✓; live not verified |
| Reddit | Hide recommended posts | ON | Fixture ✓; live not verified |
| Reddit | Subscriptions only | ON | Partial: recommended-item fixture ✓; actual subscription feed/live not verified |
| Reddit | Block promoted posts | ON | Fixture ✓; live not verified |
| Global | Debug overlay | OFF | Fixture ✓; live WebView not verified |

Instagram's **Favorites** list is an additional local text field, not a toggle. Add usernames without `@` or with `@`; duplicates are ignored. The app does not automatically scrape your following list.

## Known limitations

- **Live DOM drift:** all selectors and text markers are best-effort. Instagram and other sites can change markup, localization, or route names without notice.
- **Mobile-web parity:** some platforms push users to their native app, app store, login, consent, CAPTCHA, or app-only features. A WebView cannot guarantee those flows.
- **Sessions:** login happens on the real site. Third-party cookie restrictions, consent screens, 2FA, and site-specific storage can still interrupt a session. SocialLite does not clear cookies or cache.
- **Infinite feeds:** feed-end and endless-scroll suppression depend on DOM markers and IntersectionObserver behavior. Custom scroll containers and direct fetch loaders can bypass them.
- **Autoplay:** removing the `autoplay` attribute is reliable in the fixture; suppressing a site's JavaScript `ended`-to-next handler is heuristic and can vary by site version.
- **Favorites:** usernames are entered manually. If a post does not expose a recognizable author link, the favorites-only rule hides it rather than guessing.
- **DM reel exception:** it relies on the current `/direct/` route and Instagram's singular `/reel/` URL. Other shared-link formats may be blocked.
- **App-redirect schemes:** custom schemes (`instagram://`, `tiktok://`, `intent://`, `itms-apps://`, etc.) are blocked in `onShouldStartLoadWithRequest` so mobile sites cannot hijack the WebView into opening native apps or app stores, while HTTPS auth/SSO flows stay inside the WebView.
- **Debug mode:** revealing hidden nodes is deliberately invasive and may make the page look broken; turn it off for normal use.

## Validation performed

- `npm test`: covers route policy, multi-event DM-reel lifecycle, custom scheme blocking, programmatic SPA navigation, click interception, iOS/Android `postMessage` delivery, actual injected JavaScript, nested `end-feed` and `IntersectionObserver` filtering, live settings restoration, debug mode, favorites, nav rebalancing, `default-tab`, autoplay `ended` suppression, dark-mode defaults, and representative rules for every platform.
- `npx tsc --noEmit`: passes.
- `npx expo-doctor`: all 20 checks pass.
- `npx expo export --platform ios` and `npx expo export --platform android`: both pass and produce platform bundles.

No physical-device or authenticated live-site test was available while building this repository.
