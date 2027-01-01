import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { shouldBlockNavigation } from '../src/navigation';
import { getPlatform, PLATFORMS } from '../src/platforms';
import { createInjectionSource } from '../src/webview/injection';
import { createDefaultAppSettings, normalizeAppSettings } from '../src/settings';
import type { PlatformDefinition, PlatformSettings } from '../src/types';

function defaultSettings(platform: PlatformDefinition): PlatformSettings {
  return createDefaultAppSettings().platforms[platform.id];
}

function displayOf(element: Element | null | undefined): string | undefined {
  return (element as HTMLElement | null | undefined)?.style.display;
}

function makeDom(html: string, url = 'https://www.instagram.com/') {
  const dom = new JSDOM(html, {
    url,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  (dom.window as any).ReactNativeWebView = { postMessage: () => undefined };
  return dom;
}

function inject(
  dom: JSDOM,
  platform: PlatformDefinition,
  settings: PlatformSettings,
  debugOverlay = false,
) {
  dom.window.eval(createInjectionSource(platform, settings, debugOverlay));
  (dom.window as any).__socialLiteApply();
}

test('navigation blocks Instagram discovery routes but preserves account search', () => {
  const platform = getPlatform('instagram');
  const settings = defaultSettings(platform);
  assert.equal(shouldBlockNavigation(platform, 'https://www.instagram.com/reels/123/', 'https://www.instagram.com/', settings), true);
  assert.equal(shouldBlockNavigation(platform, 'https://www.instagram.com/explore/', 'https://www.instagram.com/', settings), true);
  assert.equal(shouldBlockNavigation(platform, 'https://www.instagram.com/explore/search/', 'https://www.instagram.com/', settings), false);
  assert.equal(shouldBlockNavigation(platform, 'https://www.instagram.com/search/keywords/', 'https://www.instagram.com/', settings), false);
  assert.equal(shouldBlockNavigation(platform, 'https://example.com/reels/123/', 'https://www.instagram.com/', settings), false);
});

test('only an individual reel from a DM thread is exempt', () => {
  const platform = getPlatform('instagram');
  const settings = defaultSettings(platform);
  const dm = 'https://www.instagram.com/direct/t/123/';
  assert.equal(shouldBlockNavigation(platform, 'https://www.instagram.com/reel/123/', dm, settings), false);
  assert.equal(shouldBlockNavigation(platform, 'https://www.instagram.com/reels/123/', dm, settings), true);
  assert.equal(shouldBlockNavigation(platform, 'https://www.instagram.com/reel/123/', 'https://www.instagram.com/', settings), true);
  settings.blockReels = false;
  assert.equal(shouldBlockNavigation(platform, 'https://www.instagram.com/reels/123/', 'https://www.instagram.com/', settings), false);
});

test('other platform route rules preserve subscriptions and search', () => {
  const youtube = getPlatform('youtube');
  const youtubeSettings = defaultSettings(youtube);
  assert.equal(shouldBlockNavigation(youtube, 'https://m.youtube.com/shorts/123', 'https://m.youtube.com/', youtubeSettings), true);
  assert.equal(shouldBlockNavigation(youtube, 'https://m.youtube.com/feed/subscriptions', 'https://m.youtube.com/', youtubeSettings), false);
  assert.equal(shouldBlockNavigation(youtube, 'https://m.youtube.com/results?search_query=test', 'https://m.youtube.com/', youtubeSettings), false);

  const reddit = getPlatform('reddit');
  const redditSettings = defaultSettings(reddit);
  assert.equal(shouldBlockNavigation(reddit, 'https://www.reddit.com/popular/', 'https://www.reddit.com/', redditSettings), true);
  assert.equal(shouldBlockNavigation(reddit, 'https://www.reddit.com/r/popular/', 'https://www.reddit.com/', redditSettings), true);
  assert.equal(shouldBlockNavigation(reddit, 'https://www.reddit.com/r/javascript/', 'https://www.reddit.com/', redditSettings), false);
});

test('injected rules hide cards, preserve DMs, and stop later feed content', () => {
  const platform = getPlatform('instagram');
  const dom = makeDom(`
    <html><body>
      <nav>
        <a id="reels-nav" href="/reels/">Reels</a>
        <a id="explore-nav" href="/explore/">Explore</a>
        <a id="dm-nav" href="/direct/inbox/">Messages</a>
      </nav>
      <main>
        <article id="reel"><a href="/reels/123/">Reel</a></article>
        <article id="sponsored"><span>Sponsored</span></article>
        <article id="normal"><a href="/friend/">Friend</a><span>Hello</span></article>
        <div id="end-marker">You're all caught up</div>
        <article id="after-end"><a href="/p/after/">After</a></article>
      </main>
    </body></html>
  `);
  inject(dom, platform, defaultSettings(platform));
  const document = dom.window.document;
  assert.equal(document.querySelector('#reels-nav')?.getAttribute('data-sociallite-hidden') !== null, true);
  // Explore/Search tab stays visible so account search works (tapping redirects to /explore/search/)
  assert.equal(document.querySelector('#explore-nav')?.hasAttribute('data-sociallite-hidden'), false);
  assert.equal(document.querySelector('#dm-nav')?.hasAttribute('data-sociallite-hidden'), false);
  assert.equal(displayOf(document.querySelector('#reel')), 'none');
  assert.equal(displayOf(document.querySelector('#sponsored')), 'none');
  assert.notEqual(displayOf(document.querySelector('#normal')), 'none');
  assert.equal(displayOf(document.querySelector('#after-end')), 'none');
  assert.equal(document.documentElement.getAttribute('data-sociallite-feed-ended'), 'true');
  dom.window.close();
});

test('live settings restore elements without reloading and debug preserves natural display', () => {
  const platform = getPlatform('instagram');
  const dom = makeDom(`
    <html><body><main>
      <article id="sponsored"><span>Sponsored</span></article>
      <article id="normal"><span>Normal post</span></article>
    </main></body></html>
  `);
  const settings = defaultSettings(platform);
  inject(dom, platform, settings);
  const document = dom.window.document;
  assert.equal(displayOf(document.querySelector('#sponsored')), 'none');

  (dom.window as any).__socialLiteUpdate({ ...settings, blockAds: false }, false);
  assert.notEqual(displayOf(document.querySelector('#sponsored')), 'none');
  assert.equal(document.querySelector('#sponsored')?.hasAttribute('data-sociallite-hidden'), false);

  (dom.window as any).__socialLiteUpdate(settings, true);
  const debugElement = document.querySelector('#sponsored') as HTMLElement;
  assert.equal(debugElement.getAttribute('data-sociallite-debug-hidden'), 'true');
  assert.equal(debugElement.getAttribute('data-sociallite-hidden'), 'instagram-ads');
  // Debug mode removes display:none rather than forcing display:block
  assert.equal(debugElement.style.display, '');
  assert.ok(document.getElementById('sociallite-debug-overlay'));

  (dom.window as any).__socialLiteUpdate(settings, false);
  assert.equal(displayOf(document.querySelector('#sponsored')), 'none');
  assert.equal(document.getElementById('sociallite-debug-overlay'), null);
  dom.window.close();
});

test('favorites keeps only listed usernames in the home feed including absolute links', () => {
  const platform = getPlatform('instagram');
  const settings = {
    ...defaultSettings(platform),
    favorites: true,
    instagramFavorites: ['friend', 'absfriend'],
  };
  const dom = makeDom(`
    <html><body><main>
      <article id="friend"><a href="/friend/">Friend</a><span>Hello</span></article>
      <article id="absfriend"><a href="https://www.instagram.com/absfriend/">AbsFriend</a><span>Hi</span></article>
      <article id="other"><a href="/other/">Other</a><span>Hello</span></article>
    </main></body></html>
  `);
  inject(dom, platform, settings);
  assert.notEqual(displayOf(dom.window.document.querySelector('#friend')), 'none');
  assert.notEqual(displayOf(dom.window.document.querySelector('#absfriend')), 'none');
  assert.equal(displayOf(dom.window.document.querySelector('#other')), 'none');
  dom.window.close();
});

test('home-only rules do not hide DM content', () => {
  const platform = getPlatform('instagram');
  const settings = { ...defaultSettings(platform), hideFeed: true };
  const dom = makeDom(`
    <html><body><main><article id="dm-reel"><a href="/reel/123/">A friend sent a reel</a></article></main></body></html>
  `, 'https://www.instagram.com/direct/t/123/');
  inject(dom, platform, settings);
  assert.notEqual(displayOf(dom.window.document.querySelector('#dm-reel')), 'none');
  dom.window.close();
});

test('mutation observer applies rules to newly inserted content', async () => {
  const platform = getPlatform('instagram');
  const settings = { ...defaultSettings(platform), blockSuggestedPosts: false };
  const dom = makeDom('<html><body><main><article id="normal"><span>Normal</span></article></main></body></html>');
  inject(dom, platform, settings);
  const article = dom.window.document.createElement('article');
  article.id = 'late-ad';
  article.innerHTML = '<span>Sponsored</span>';
  dom.window.document.querySelector('main')?.appendChild(article);
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(article.style.display, 'none');
  dom.window.close();
});

test('all platform selectors and route expressions are syntactically valid', () => {
  const dom = new JSDOM('<html><body></body></html>');
  for (const platform of PLATFORMS) {
    for (const rule of platform.rules) {
      for (const selector of rule.selectors || []) {
        assert.doesNotThrow(() => dom.window.document.querySelectorAll(selector), `${platform.id}: ${selector}`);
      }
      if (rule.has) {
        assert.doesNotThrow(() => dom.window.document.querySelectorAll(rule.has!), `${platform.id}: has ${rule.has}`);
      }
      if (rule.notHas) {
        assert.doesNotThrow(() => dom.window.document.querySelectorAll(rule.notHas!), `${platform.id}: notHas ${rule.notHas}`);
      }
      for (const pattern of rule.textPatterns || []) {
        assert.doesNotThrow(() => new RegExp(pattern), `${platform.id}: ${pattern}`);
      }
      for (const marker of rule.endMarkers || []) {
        assert.doesNotThrow(() => new RegExp(marker), `${platform.id}: ${marker}`);
      }
    }
    for (const route of platform.routes) {
      assert.doesNotThrow(() => new RegExp(route.pattern), `${platform.id}: ${route.pattern}`);
    }
  }
  dom.window.close();
});

test('persisted settings default to dark mode, merge with defaults, and reject malformed values', () => {
  const fresh = createDefaultAppSettings();
  assert.equal(fresh.darkMode, true);

  const normalized = normalizeAppSettings({
    platforms: { instagram: { blockReels: false, instagramFavorites: ['Friend'] } },
    debugOverlay: true,
    darkMode: false,
  });
  assert.equal(normalized.platforms.instagram.blockReels, false);
  assert.deepEqual(normalized.platforms.instagram.instagramFavorites, ['Friend']);
  assert.equal(normalized.platforms.instagram.blockAds, true);
  assert.equal(normalized.debugOverlay, true);
  assert.equal(normalized.darkMode, false);
  assert.equal(normalizeAppSettings(null).platforms.instagram.blockReels, true);
  assert.equal(normalizeAppSettings(null).darkMode, true);
});
