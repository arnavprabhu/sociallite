# Security Policy

## Privacy & Security Architecture

SocialLite is designed to be auditable, local-first, and minimally privileged:

- **Zero backend servers & zero telemetry:** SocialLite has no backend, no proxy server, no analytics SDK, and no crash-reporting service. Your device communicates directly with the official mobile websites (`instagram.com`, `m.youtube.com`, `x.com`, `linkedin.com`).
- **Zero credential access:** Sign-in happens directly on each platform's genuine mobile web origin inside the operating system's WebView (`WKWebView` on iOS, `WebView` on Android). SocialLite never reads, intercepts, stores, or transmits passwords, OAuth tokens, cookies, or private messages.
- **Local-only settings storage:** User preferences (per-platform toggles, Favorites username list, dark mode, Debug overlay) are stored strictly on-device via `@react-native-async-storage/async-storage` under the key `@sociallite/settings/v1` (see [`src/settings.ts`](src/settings.ts)). Malformed stored data is discarded and normalized against defaults.
- **Auditable native iOS OAuth popup patch:** On `npm install`, [`scripts/patch-webview-popups.js`](scripts/patch-webview-popups.js) applies a small, self-contained Objective-C patch to `node_modules/react-native-webview/apple/RNCWebViewImpl.m`. By default, `react-native-webview` returns `nil` from `webView:createWebViewWithConfiguration:forNavigationAction:windowFeatures:`, which breaks `window.opener` handshakes required by Google and Apple OAuth popups. The patch:
  - Triggers only for non-main-frame popups matching OAuth heuristics (`accounts.google.com`, `appleid.apple.com`, `oauth`, `ux_mode=popup`, `/gsi/`, empty URL, or `about:blank`).
  - Renders a temporary in-view `WKWebView` using the WebView's existing `WKWebViewConfiguration` and user agent, topped with a native **Cancel** button.
  - Tears down and cleans up the popup in `webViewDidClose:` or when the user taps **Cancel**.
  - Is verified on every CI run to ensure the patch applied cleanly against the pinned `react-native-webview` version.
- **Custom URL scheme & App Store redirect blocking:** [`src/navigation.ts`](src/navigation.ts) enforces a strict allowlist of web/WebView protocols (`https:`, `http:`, `about:`, `data:`, `blob:`) and blocks all custom native deep-link schemes (such as `instagram://`, `youtube://`, `intent://`, `itms-apps://`, etc.) as well as App Store and Play Store redirect hosts (`apps.apple.com`, `itunes.apple.com`, `play.google.com`, `market.android.com`). This prevents mobile websites from hijacking the WebView into opening native apps or external store prompts.

## Supported Versions

Security fixes are maintained for the current major release line:

| Version | Supported |
| ------- | --------- |
| `1.x`   | Yes       |
| `< 1.0` | No        |

## Reporting a Vulnerability

If you discover a security or privacy vulnerability in SocialLite (for example, an injection bypass, unexpected external data transmission, URL scheme bypass, or unsafe behavior in the WebView bridge or native popup patch), **please do not open a public GitHub issue.**

Instead, report it privately via GitHub Security Advisories:

- **Report URL:** <https://github.com/arnavprabhu/sociallite/security/advisories/new>

Please include:

- A clear description of the vulnerability and its potential impact
- Steps to reproduce (and a minimal proof of concept if possible)
- Affected platform(s), OS version, and commit SHA or release tag
- Any suggested mitigation or patch

### What to Expect

- **Acknowledgement:** Within 72 hours of your report.
- **Triage & fix:** Confirmed vulnerabilities will be prioritized and patched privately before public disclosure, with credit given to the reporter unless you prefer to remain anonymous.
