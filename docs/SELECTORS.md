# Selector Maintenance & Platform Authoring Guide

Social websites update their mobile DOM frequently. SocialLite is designed so anyone can diagnose a broken rule in minutes, fix it with durable semantic selectors, verify it with fast JSDOM tests, or add an entirely new toggle or platform.

---

## 1. Diagnosing Broken Selectors with the Debug Overlay

SocialLite includes a built-in **Debug overlay** so you can see exactly which elements are being matched—and which rule ID matched them—directly on your phone or simulator.

### How to use it
1. Toggle **Debug** on from the top-right of the SocialLite home screen (or inside any platform's **Settings** sheet under **APP & DEVELOPER → Debug overlay**).
2. Open the platform you want to inspect.
3. In Debug mode:
   - Hidden elements are **not collapsed** (`display` is restored).
   - Every matched element gets a **3px red outline** (`#FF3B30`), `45%` opacity, and a **red tag in its top-left corner** displaying its `rule.id` (for example, `instagram-ads-smart-label` or `youtube-shorts-shelves`).
   - A floating badge at the bottom-left displays `SocialLite debug: <N> hidden`.

### Interpreting what you see
- **A distraction (ad, Shorts shelf, Reels tab) has NO red outline:** The site changed its DOM structure, attribute, or label text so none of the platform's rules matched it. Inspect the live DOM using Safari Web Inspector (iOS Debug/Simulator) or `chrome://inspect/#devices` (Android Debug), then update the relevant rule in `src/rules/<platform>.ts`.
- **A legitimate post or UI element HAS a red outline:** Read the red rule-ID badge directly on the element! That tells you the exact `FilterRule.id` (or built-in `app-upsell-*` tag) that over-matched, so you can tighten its `selectors`, `scope`, `container`, or `notHas` guard.

---

## 2. Schema Reference (`src/types.ts` & `src/webview/injection.ts`)

All platforms are declared as `PlatformDefinition` objects in `src/rules/<platform>.ts` and registered in `src/platforms.ts`.

### `PlatformDefinition`

```ts
export interface PlatformDefinition {
  id: PlatformId;              // Must be added to PLATFORM_IDS in src/types.ts
  name: string;                // Display name shown on HomeScreen & top bar
  url: string;                 // Initial URL loaded in the WebView
  origin: string;              // Canonical origin used for same-site host matching
  userAgent: string;           // Mobile Safari UA used on iOS
  accent: string;              // Brand hex color (e.g. '#E1306C')
  settings: SettingDefinition[];
  defaultSettings: PlatformSettings; // Record<string, boolean | string[]>
  rules: FilterRule[];
  routes: RouteRule[];
}
```

### `SettingDefinition`

```ts
export interface SettingDefinition {
  key: string;                 // Must match a key in defaultSettings
  label: string;               // Row label in SettingsSheet
  info: string;                // Text shown when tapping the (i) info icon
  badge?: 'Beta' | 'New';      // Optional pill badge next to the label
  section?: 'blocking' | 'settings'; // Groups into "Blocking" or "SETTINGS"
}
```

### `RouteRule`

```ts
export interface RouteRule {
  pattern: string;             // RegExp source tested against URL.pathname
  setting: string;             // Setting key that enables this route block
  allowDmReel?: boolean;       // Instagram-specific: allow single /reel/ from /direct/
}
```

### `FilterRule`

```ts
export type FilterScope = 'all' | 'home' | 'explore';

export type FilterMode =
  | 'hide'
  | 'ad-detect'
  | 'favorites-only'
  | 'hide-feed'
  | 'end-feed'
  | 'infinite-scroll'
  | 'autoplay'
  | 'default-tab';

export interface FilterRule {
  id: string;                  // Unique ID shown in Debug overlay tags
  setting: string;             // Setting key that gates this rule
  selectors?: string[];        // CSS selectors queried via document.querySelectorAll
  textPatterns?: string[];     // Case-insensitive RegExp sources tested against trimmed text nodes
  container?: string;          // Optional element.closest() selector to hide an enclosing card/nav item
  has?: string;                // Only match if element.querySelector(has) succeeds
  notHas?: string;             // Skip match if element.querySelector(notHas) succeeds
  scope?: FilterScope;         // Restrict rule to 'all' (default), 'home', or 'explore'
  mode?: FilterMode;           // Filtering engine behavior (defaults to 'hide')
  accountSelector?: string;    // Used by 'favorites-only' to extract author profile links
  listKey?: string;            // Setting key holding string[] allowlist for 'favorites-only'
  endMarkers?: string[];       // RegExp sources for 'end-feed' caught-up markers
  tabText?: string;            // Target tab label for 'default-tab'
}
```

### `FilterScope` Reference

| Scope | When It Matches (`src/webview/injection.ts`) |
| :--- | :--- |
| `'all'` (default) | Every route on the platform. |
| `'home'` | Only when `isHome()` is true: pathname is `/`, `/home`, `/feed`, or `/feed/` **and** `isAuthPage()` is false. |
| `'explore'` | Pathname starts with `/explore` or `/search`. |

### `FilterMode` Reference

Every mode implemented in `src/webview/injection.ts`:

| Mode | Implementation | Behavior |
| :--- | :--- | :--- |
| `'hide'` *(default)* | `applyRegularRule` | Queries `selectors` (applying optional `has` / `notHas` guards) and scans visible text nodes against `textPatterns`. Resolves the hide target via `targetFor(el, rule)` (using `container`, plus `findPostCard()` fallback when `container` mentions `article`). |
| `'hide-feed'` | `applyRegularRule` + `IntersectionObserver` | Runs the same DOM hiding as `'hide'` (typically scoped to `'home'`). When setting key `hideFeed` is enabled on home, the wrapped `IntersectionObserver` also suppresses continuation/hidden-target callbacks to prevent endless fetch loops. |
| `'ad-detect'` | `applyAdDetect` | Smart ad detector (skipped on `isAuthPage()`). On Home, hides enclosing post cards containing `l.instagram.com`, `/ads/`, or `ad_id=` links (`<id>-link`). Scans compact leaf/inline elements using `visibleTextOf()` (stripping `display:none`/`opacity:0` decoys and zero-width characters) to catch split-span `"Sponsored"`, `"Paid partnership with ..."`, `"Ad"` (`<id>-label`), and Home ad CTA bars like `"Order now"` / `"Learn more"` (`<id>-cta`). |
| `'favorites-only'` | `applyFavorites` | Queries post elements (`selectors[0] || 'article'`), extracts the first non-reserved same-site profile username via `postUsername(post, accountSelector)`, and hides any post whose author is not in `settings[listKey]`. |
| `'end-feed'` | `applyEndFeed` + `IntersectionObserver` + `scroll` | Searches text nodes for any regex in `endMarkers`. Once found, sets `state.feedEnded = true`, walks upward to `<main>` hiding every following sibling at every nesting level (`<id>-after-end`), collapses trailing virtualized `padding-bottom` spacers, hides post-marker `"Loading"` containers (`<id>-loading-after-end`), and suppresses `IntersectionObserver` / bottom scroll events below the marker. |
| `'infinite-scroll'` | `applyInfiniteScroll` + `IntersectionObserver` | Hides containers whose text matches `^(loading|loading more|more posts)$`. Paired with setting `blockEndlessScroll`, suppresses bottom scroll events and hides intersecting end-of-list sentinels. |
| `'autoplay'` | `applyAutoplay` + capture `ended` listener | Paired with setting `blockAutoplay`: removes `autoplay` attribute/property from all `<video>` elements, clicks YouTube autonav toggle buttons off once, and stops propagation of `video` `ended` events in capture phase. |
| `'default-tab'` | `applyDefaultTab` | Finds a tab/button/link matching `tabText` (handling exact, visible, leaf, and doubled text like `"FollowingFollowing"`). Clicks it if no other visible tab is already selected, retrying up to 8 times with a 250ms cooldown. |

---

## 3. Selector Durability Best Practices

Social platforms obfuscate CSS class names on almost every deploy (e.g., `.x1lliihq`, `.css-175oi2r`). Follow these guidelines so rules survive redesigns:

1. **Never rely on generated/hashed class names.** Prefer stable semantic signals in this priority order:
   - `href` patterns (`a[href*="/reels/"]`, `a[href*="/shorts"]`, `a[href*="/ads/"]`)
   - ARIA attributes & roles (`[role="tab"]`, `[role="listitem"]`, `[aria-label*="Sponsored" i]`)
   - Custom element tags (`ytm-reel-shelf-renderer`, `ytm-ad-slot-renderer`, `ytm-pivot-bar-item-renderer`)
   - Explicit test/data hooks (`[data-testid="trend"]`, `[data-test-id="promoted"]`)
   - Anchored visible text patterns (`^Suggested for you$`, `^Promoted$`, `^Trending$`)
2. **Always anchor `textPatterns` tightly.** Use `^...$` or `\b` so a post whose caption mentions *"this is not sponsored"* doesn't get hidden by a loose `Sponsored` regex.
3. **Hide the right `container`, never the whole page.**
   - List container candidates from most specific to broadest (e.g., `'[role="listitem"], article, [role="article"], li, section'`).
   - Built-in `isForbiddenContainer()` prevents `findPostCard()` and `findStoryTray()` from climbing into `<main>`, `<nav>`, `<header>`, `<footer>`, `<body>`, or any container holding a password/username input.
4. **Protect carousels and non-target siblings with `has` / `notHas`.**
   - Example from `src/rules/instagram.ts`: `instagram-single-video-posts` uses `has: 'video'` and `notHas: 'button[aria-label="Next"], [aria-label*="Carousel" i], a[href*="/reels/"], a[href*="/reel/"]'` so single-video posts are hidden without breaking photo/video carousels.
5. **Respect `isAuthPage()` and `isSiteChrome()`.**
   - Rules with `scope: 'home'` automatically skip login/challenge pages because `isHome()` checks `if (isAuthPage()) return false;`.
   - Built-in app-upsell hiding (`suppressAppUpsells`) refuses to touch any dialog containing `input[type="password"]`, `input[name="username"]`, or `textarea`, and stops climbing at `isSiteChrome()` (headers, navbars, search boxes, DM inbox links). Keep the same discipline in any custom logic you add.

---

## 4. Step-by-Step: Adding a New Toggle to an Existing Platform

Suppose you want to add a toggle `hideShopTab` to Instagram:

1. **Add the default value** in `src/rules/instagram.ts` under `defaultSettings`:
   ```ts
   hideShopTab: false,
   ```
2. **Add the UI setting metadata** in `src/rules/instagram.ts` under `settings`:
   ```ts
   {
     key: 'hideShopTab',
     label: 'Hide Shop tab',
     info: 'Hides the Shop navigation item and blocks /shop/ routes.',
     section: 'settings',
   },
   ```
3. **Add the `FilterRule` (and optional `RouteRule`)** in `src/rules/instagram.ts`:
   ```ts
   // In rules:
   {
     id: 'instagram-shop-nav',
     setting: 'hideShopTab',
     selectors: ['a[href*="/shop"]'],
     container: navigationContainer,
   },
   // In routes (optional):
   { pattern: '^/shop(?:/|$)', setting: 'hideShopTab' },
   ```
   *(Because `normalizeAppSettings()` merges `platform.defaultSettings` with existing `AsyncStorage` data, existing users automatically inherit the new setting safely.)*
4. **Add a JSDOM regression test** in `tests/platformRules.test.ts` (and `tests/routes.test.ts` if you added a route rule).
5. **Validate:**
   ```bash
   npm run typecheck
   npm test
   ```

---

## 5. Step-by-Step: Adding an Entirely New Platform

To add a brand-new platform (for example, `reddit`):

1. **Register the platform ID** in `src/types.ts`:
   ```ts
   export const PLATFORM_IDS = [
     'instagram',
     'youtube',
     'x',
     'linkedin',
     'reddit',
   ] as const;
   ```
2. **Create `src/rules/reddit.ts`** exporting a `PlatformDefinition` object with `id`, `name`, `url`, `origin`, `userAgent`, `accent`, `defaultSettings`, `settings`, `rules`, and `routes`.
3. **Register it in `src/platforms.ts`**:
   Import `reddit` and add it to the `PLATFORMS` array.
4. **Add a vector icon** in `src/components/PlatformIcon.tsx`:
   Add a `case 'reddit':` branch rendering a crisp `64x64` SVG mark. TypeScript will enforce exhaustiveness if you check all `PlatformId` cases.
5. **Add test coverage**:
   - DOM rule fixtures in `tests/platformRules.test.ts`
   - Route guard cases in `tests/routes.test.ts`
   - Run `npm run typecheck && npm test`.

---

## 6. Writing & Running JSDOM Regression Tests

SocialLite runs fast, deterministic DOM tests in Node.js using `tsx` and `jsdom`—no simulator or browser required.

### Run the suite

```bash
npm run typecheck   # tsc --noEmit
npm test            # tsx --test tests/*.test.ts
```

### Anatomy of a rule test (`tests/platformRules.test.ts`)

```ts
test('Hides target distraction without hiding normal content', () => {
  const platform = getPlatform('instagram');
  const settings: PlatformSettings = {
    ...createDefaultAppSettings().platforms.instagram,
    blockAds: true,
  };

  const dom = runFixture(
    platform,
    `
      <html><body><main>
        <article id="ad-post"><span>Sponsored</span></article>
        <article id="friend-post"><a href="/friend/">friend</a><img alt="Hi" /></article>
      </main></body></html>
    `,
    settings,
  );

  const doc = dom.window.document;
  assert.equal((doc.getElementById('ad-post') as HTMLElement).style.display, 'none');
  assert.notEqual((doc.getElementById('friend-post') as HTMLElement).style.display, 'none');

  // Always verify toggling the setting off restores the element!
  (dom.window as any).__socialLiteUpdate({ ...settings, blockAds: false }, false);
  assert.notEqual((doc.getElementById('ad-post') as HTMLElement).style.display, 'none');
  dom.window.close();
});
```

**Good test habits:**
- Include **both** a positive case (the distraction is hidden) and a negative control (normal friend posts / comments / navigation stay visible).
- Test toggling the setting off via `window.__socialLiteUpdate(...)` to prove `restoreStaleHidden()` cleanly restores the DOM.
- When fixing a real-world breakage, paste a minimal anonymized HTML snippet of the live DOM that broke into a new `test(...)` so it never regresses.

---

## Related Docs

- [ARCHITECTURE.md](./ARCHITECTURE.md) — Deep dive into `injection.ts` and `navigation.ts`
- [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) — Quick triage when a site layout changes
- [CONTRIBUTING.md](../CONTRIBUTING.md) — How to submit selector fixes and new platforms
