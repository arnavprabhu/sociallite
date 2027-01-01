# Contributing to SocialLite

Thanks for helping make social media calmer, faster, and more intentional. Whether you are fixing a broken selector, adding a new filter toggle, improving setup docs, or proposing a new platform, contributions are welcome.

## Philosophy

Please keep these core principles in mind when contributing:

- **Local-first & zero backend:** SocialLite never talks to a third-party proxy, sync server, or analytics endpoint. All filtering happens inside the on-device WebView and all settings live locally in `AsyncStorage`.
- **Privacy-preserving:** Never read, intercept, log, or transmit user credentials, cookies, DMs, or browsing data.
- **Minimal dependencies:** Avoid adding heavy npm packages or native modules unless strictly necessary. Prefer standard Web APIs, React Native built-ins, and small, auditable code.
- **Self-deployable:** Anyone should be able to clone the repository, run `npm run setup` with their own bundle identifier, and build directly to their phone without hidden secrets or paid services.
- **Prefer semantic selectors:** Target `href`, `aria-label`, ARIA `role`, `data-testid` / `data-test-id`, custom element tags (e.g., `ytm-*`), and visible text patterns rather than brittle hashed CSS class names.

## Quick Dev Setup

1. **Fork and clone** the repository, then install dependencies (this automatically runs `scripts/patch-webview-popups.js` via `postinstall`):

   ```bash
   npm install
   ```

2. **Configure your local bundle identifier** if you plan to run on a physical device or simulator:

   ```bash
   npm run setup
   ```

3. **Enable the commit message template** so every `git commit` opens with SocialLite's Conventional Commits guide:

   ```bash
   git config commit.template .gitmessage
   ```

4. **Run the verification suite** to confirm your environment is healthy:

   ```bash
   npm run typecheck      # runs npx tsc --noEmit
   npm test               # runs JSDOM rule, route, and engine tests
   npx expo-doctor        # validates Expo project configuration and dependencies
   ```

## Commit Convention

SocialLite uses [Conventional Commits](https://www.conventionalcommits.org/) configured via [`.gitmessage`](.gitmessage):

```text
<type>(<scope>): <short summary>
```

- **Types:** `feat`, `fix`, `rules`, `docs`, `chore`, `test`, `refactor`, `ci`, `build`
- **Scopes:** `instagram`, `youtube`, `x`, `linkedin`, `engine`, `webview`, `ui`, `setup`, `docs`, `ci`

Examples:

- `rules(instagram): hide updated sponsored label in home feed`
- `fix(webview): keep DM single-reel exemption active across redirects`
- `feat(youtube): add toggle to hide live chat replay`
- `test(linkedin): add JSDOM fixture for My Network PYMK section`

## Updating Broken Selectors

Mobile web platforms update their DOM regularly. When a distraction leaks through or a legitimate element gets hidden:

1. Enable **Debug Overlay** inside SocialLite's settings to inspect the active route, matched rule IDs, and hidden element counts.
2. Inspect the live mobile web DOM using Safari Web Inspector (iOS) or Chrome DevTools (`chrome://inspect` on Android).
3. Update the rule in `src/rules/<platform>.ts`, preferring structural attributes (`href`, `role`, `aria-label`, custom tags, or exact `textPatterns`) and scoping carefully (`scope: 'home' | 'explore' | 'all'`, `container`, `has`, `notHas`).
4. Add or update a realistic JSDOM fixture in `tests/platformRules.test.ts` (and `tests/routes.test.ts` if navigation rules changed) that fails before your fix and passes after.
5. Run `npm run typecheck && npm test`.

For a full walkthrough on inspecting mobile WebViews and writing resilient rules, see [`docs/SELECTORS.md`](docs/SELECTORS.md).

## Adding New Toggles or Platforms

### Architecture Overview

- `src/types.ts` — Core TypeScript types (`PlatformId`, `PlatformDefinition`, `FilterRule`, `RouteRule`, `SettingDefinition`).
- `src/rules/<platform>.ts` — Declarative per-platform definition: mobile URL, origin, User-Agent, accent color, default settings, UI setting metadata, DOM filter rules, and blocked routes.
- `src/platforms.ts` — Central platform registry (`PLATFORMS` and `getPlatform`).
- `src/navigation.ts` — Pure URL & navigation-guard logic (blocked routes, DM reel exemption, custom scheme & App Store blocking).
- `src/settings.ts` — Default settings creation and normalization under `@sociallite/settings/v1`.
- `src/webview/` — Injected client script (MutationObserver, SPA history hooks, `postMessage` live settings sync, Debug overlay) and React Native WebView wrapper.

### Adding a New Toggle to an Existing Platform

1. Add the setting key and sensible default in `defaultSettings` inside `src/rules/<platform>.ts`.
2. Add a user-facing label and clear `info` description in `settings` inside `src/rules/<platform>.ts`.
3. Add the corresponding `rules` and/or `routes` entries referencing that `setting` key.
4. Add JSDOM tests in `tests/platformRules.test.ts` covering both:
   - **Positive case:** the target distraction is hidden when enabled and stays visible when disabled.
   - **Non-regression case:** nearby legitimate UI (e.g., DMs, search, carousels, comments, subscriptions) is not hidden.

### Adding a New Platform

Before opening a large PR for a new platform, please open a [Platform or Filter Request](.github/ISSUE_TEMPLATE/platform-request.yml) issue so we can align on scope and mobile web viability.

When implementing:

1. Add the platform ID to `PLATFORM_IDS` in `src/types.ts`.
2. Create `src/rules/<platform>.ts` with `PlatformDefinition` and register it in `src/platforms.ts`.
3. Add full JSDOM rule fixtures in `tests/platformRules.test.ts` and route-guard coverage in `tests/routes.test.ts`.
4. Verify login, navigation, and toggles live on a mobile device or simulator.

## Pull Request Guidelines

- Keep PRs focused on a single concern (e.g., one selector fix, one toggle, or one bug fix).
- Fill out all sections of [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md), including before/after screenshots or Debug overlay evidence for UI or selector changes.
- Ensure CI passes cleanly: `npm run typecheck`, `npm test`, `npx expo-doctor`, and WebView patch verification.
- Never commit personal Apple Developer Team IDs, signing certificates, provisioning profiles, or private bundle identifiers if you ran `npm run setup` locally.
