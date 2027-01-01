# Changelog

All notable changes to SocialLite are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2027-01-01

Initial public open-source release of SocialLite — a local-first, privacy-preserving mobile wrapper that strips addictive feeds, short-form video, ads, and algorithmic distractions from social media while keeping intentional workflows intact.

### Added

#### 4 Live-Verified Platforms
- **Instagram (`https://www.instagram.com/`)** — 13 configurable toggles:
  - Block Reels (removes the Reels tab, re-spaces the 4 remaining bottom-bar icons, hides feed Reels, blocks `/reels/` routes, while preserving an explicit DM single-reel exemption so individual `/reel/` links opened from a DM thread still play).
  - Block Post Search (blocks the Explore post grid while keeping `/explore/search/` account search usable).
  - Block Ads (selector, text-pattern, and smart `ad-detect` heuristics) and Block Story Ads.
  - Block Suggested Posts (hides suggested/recommended cards and stops the home feed at Instagram's "You're all caught up" marker).
  - Favorites mode (show only home-feed posts from usernames in your custom `instagramFavorites` list).
  - Hide single-video posts (without hiding carousels), Hide reposts *(Beta)*, Hide AI-labelled posts *(Beta)*, Hide comments, Hide stories, Hide saved posts, and Hide feed (keeping DMs, profiles, and posting available).
- **YouTube (`https://m.youtube.com/`)** — 5 configurable toggles:
  - Block Shorts (hides Shorts shelves, lockups, and navigation pivot tab; blocks `/shorts/` routes).
  - Hide home recommendations (hides the home feed and filter chips while keeping Subscriptions and search; blocks `/feed/trending`).
  - Block autoplay-next (disables autoplay toggles/attributes and suppresses ended-to-next navigation).
  - Hide end-screen suggestions (hides Up next, related-video sections, and end-screen overlays while keeping comments).
  - Block ads (hides mobile and desktop ad slots and promoted video renderers).
- **X (`https://x.com/home`)** — 4 configurable toggles:
  - Hide For You (hides the For You tab and automatically switches the home timeline to Following).
  - Hide trends (hides Trending, Today's news, and Explore trend modules while keeping Search).
  - Hide Who to follow and Block promoted posts.
- **LinkedIn (`https://www.linkedin.com/feed/`)** — 3 configurable toggles:
  - Block promoted posts (collapses full `listitem` ad containers as well as promoted/sponsored markers).
  - Block suggested posts.
  - Hide People you may know (covers Feed and My Network PYMK sections, plus Try the App banner suppression).

#### Core Injection & Navigation-Guard Engine
- Resilient DOM filtering engine using `MutationObserver`, semantic selectors, text-node pattern matching, scope filtering (`home`, `explore`, `all`), and special modes (`ad-detect`, `favorites-only`, `hide-feed`, `end-feed`, `autoplay`, `default-tab`).
- SPA navigation interception (`history.pushState` / `replaceState` / `popstate`) paired with native WebView route evaluation.
- Hardened URL & navigation guard (`src/navigation.ts`) blocking custom native deep-link schemes (`instagram://`, `youtube://`, `intent://`, `itms-apps://`, etc.) and App Store / Play Store redirect hosts.
- Live settings synchronization over WebView `postMessage` without reloading pages, persisted locally in `AsyncStorage` (`@sociallite/settings/v1`).
- Built-in optional **Debug Overlay** for inspecting active routes, matched rule IDs, and hidden element counts.

#### Native iOS OAuth Popup Support
- Postinstall patch (`scripts/patch-webview-popups.js`) for `react-native-webview`'s `RNCWebViewImpl.m` enabling in-view `WKWebView` OAuth popups (Google, Apple, and generic `ux_mode=popup` flows) with a native Cancel bar and automatic `webViewDidClose:` teardown so `window.opener` handshakes complete cleanly.

#### Design & Native iOS Experience
- Dark-mode-first native iOS interface with per-platform accent styling, bottom settings sheets, and quick platform switching.
- Bespoke 1024x1024 SocialLite app icon and matching vector mark in the HomeScreen header.

#### Self-Deployment, Documentation & Tooling
- Interactive `npm run setup` CLI to configure a bring-your-own bundle identifier and local signing metadata.
- Comprehensive documentation covering architecture, selector maintenance, troubleshooting, and iOS/Android deployment guides (`docs/`).
- Automated JSDOM rule, route, history, and `postMessage` test suite (`tests/*.test.ts`), TypeScript typechecking (`npm run typecheck`), `npx expo-doctor`, and GitHub Actions CI (`.github/workflows/ci.yml`).
- Open-source community files: MIT `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `.gitmessage`, PR template, and YAML GitHub issue forms.

[Unreleased]: https://github.com/arnavprabhu/sociallite/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/arnavprabhu/sociallite/releases/tag/v1.0.0
