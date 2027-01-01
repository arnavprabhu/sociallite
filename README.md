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

