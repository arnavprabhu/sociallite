import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { getPlatform } from '../src/platforms';
import { createDefaultAppSettings } from '../src/settings';
import { createInjectionSource } from '../src/webview/injection';
import type { PlatformDefinition, PlatformSettings } from '../src/types';

function defaults(platform: PlatformDefinition): PlatformSettings {
  return createDefaultAppSettings().platforms[platform.id];
}

function displayOf(element: Element | null | undefined): string | undefined {
  return (element as HTMLElement | null | undefined)?.style.display;
}

function runFixture(
  platform: PlatformDefinition,
  html: string,
  settings: PlatformSettings,
  url?: string,
) {
  const dom = new JSDOM(html, {
    url: url || platform.url,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  (dom.window as any).ReactNativeWebView = { postMessage: () => undefined };
  dom.window.eval(createInjectionSource(platform, settings, false));
  (dom.window as any).__socialLiteApply();
  return dom;
}

test('Instagram Block Reels hides feed reels without hiding regular friend video posts and rebalances nav', () => {
  const platform = getPlatform('instagram');
  const dom = runFixture(platform, `
    <html><body>
      <nav>
        <ul id="tab-list">
          <li id="home-tab"><a href="/">Home</a></li>
          <li id="reels-tab"><a href="/reels/">Reels</a></li>
          <li id="dm-tab"><a href="/direct/inbox/">Messages</a></li>
        </ul>
      </nav>
      <main>
        <article id="feed-reel-singular"><a href="/reel/123/">Reel</a><video></video></article>
        <article id="feed-reel-plural"><a href="/reels/456/">Reels</a></article>
        <article id="friend-video"><a href="/friend/">Friend</a><video></video></article>
      </main>
    </body></html>
  `, defaults(platform));
  const document = dom.window.document;
  assert.equal(displayOf(document.getElementById('reels-tab')), 'none');
  assert.equal(document.getElementById('tab-list')?.getAttribute('data-sociallite-rebalance'), 'true');
  assert.equal(displayOf(document.getElementById('feed-reel-singular')), 'none');
  assert.equal(displayOf(document.getElementById('feed-reel-plural')), 'none');
  assert.notEqual(displayOf(document.getElementById('friend-video')), 'none');

  // Turning off blockReels restores the tab and clears rebalancing
  (dom.window as any).__socialLiteUpdate({ ...defaults(platform), blockReels: false }, false);
  assert.notEqual(displayOf(document.getElementById('reels-tab')), 'none');
  assert.equal(document.getElementById('tab-list')?.hasAttribute('data-sociallite-rebalance'), false);
  dom.window.close();
});

test('Instagram hideSingleVideoPosts works independently and preserves video carousels', () => {
  const platform = getPlatform('instagram');
  const settings: PlatformSettings = {
    ...defaults(platform),
    blockReels: false,
    hideSingleVideoPosts: true,
  };
  const dom = runFixture(platform, `
    <html><body><main>
      <article id="single-video"><a href="/friend/">Friend</a><video></video></article>
      <article id="video-carousel"><a href="/friend/">Friend</a><video></video><button aria-label="Next">Next</button></article>
      <article id="photo-post"><a href="/friend/">Friend</a><img alt="Photo" /></article>
    </main></body></html>
  `, settings);
  const document = dom.window.document;
  assert.equal(displayOf(document.getElementById('single-video')), 'none');
  assert.notEqual(displayOf(document.getElementById('video-carousel')), 'none');
  assert.notEqual(displayOf(document.getElementById('photo-post')), 'none');
  dom.window.close();
});

test('Instagram optional post, comment, story, saved, and hideFeed rules work without breaking carousels', () => {
  const platform = getPlatform('instagram');
  const settings: PlatformSettings = {
    ...defaults(platform),
    hideReposts: true,
    hideAiPosts: true,
    blockStoryAds: true,
    hideComments: true,
    hideStories: true,
    hideSavedPosts: true,
    blockSuggestedPosts: true,
  };
  const dom = runFixture(platform, `
    <html><body>
      <nav>
        <a id="stories" href="/stories/123/">Stories</a>
        <a id="saved" href="/friend/saved/">Saved</a>
        <a id="messages" href="/direct/inbox/">Messages</a>
      </nav>
      <main>
        <article id="repost"><span>Reposted by friend</span></article>
        <article id="ai"><span>AI-generated</span></article>
        <article id="story-ad"><span>Sponsored story</span></article>
        <article id="suggested"><span>Suggested for you</span></article>
        <article id="carousel-post">
          <ul id="carousel-slides"><li>Slide 1</li><li>Slide 2</li></ul>
          <div id="comments" aria-label="Comments"><span>Nice!</span></div>
        </article>
      </main>
    </body></html>
  `, settings);
  const document = dom.window.document;
  for (const id of ['stories', 'saved', 'repost', 'ai', 'story-ad', 'suggested', 'comments']) {
    assert.equal(displayOf(document.getElementById(id)), 'none', id);
  }
  assert.notEqual(displayOf(document.getElementById('carousel-slides')), 'none');
  assert.notEqual(displayOf(document.getElementById('carousel-post')), 'none');
  assert.notEqual(displayOf(document.getElementById('messages')), 'none');

  // Enable hideFeed on home: hides feed posts while keeping nav intact
  (dom.window as any).__socialLiteUpdate({ ...settings, hideFeed: true }, false);
  assert.equal(displayOf(document.getElementById('carousel-post')), 'none');
  assert.notEqual(displayOf(document.getElementById('messages')), 'none');
  dom.window.close();
});

test('Instagram Explore search removes post cards while retaining account results', () => {
  const platform = getPlatform('instagram');
  const dom = runFixture(platform, `
    <html><body><main>
      <article id="post-result"><a href="/p/123/">Post</a></article>
      <article id="account-result"><a href="/friend/">Friend</a></article>
    </main></body></html>
  `, defaults(platform), 'https://www.instagram.com/explore/search/');
  assert.equal(displayOf(dom.window.document.getElementById('post-result')), 'none');
  assert.notEqual(displayOf(dom.window.document.getElementById('account-result')), 'none');
  dom.window.close();
});

test('Instagram end-feed hides posts inside nested React wrappers and preserves above-marker IntersectionObserver', () => {
  const platform = getPlatform('instagram');
  const dom = new JSDOM(`
    <html><body><main>
      <div class="react-shell">
        <div class="feed-list">
          <article id="friend-post"><a href="/friend/">Friend</a><span>Hello</span></article>
          <div id="caught-up-wrap"><span>You’re all caught up</span></div>
          <article id="nested-after-1"><a href="/other/">Suggested 1</a></article>
          <article id="nested-after-2"><a href="/other2/">Suggested 2</a></article>
        </div>
        <div id="later-section"><span>More content</span></div>
      </div>
    </main></body></html>
  `, {
    url: platform.url,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });

  const observers: Array<{ cb: (entries: any[], obs: any) => void }> = [];
  (dom.window as any).IntersectionObserver = class FakeIntersectionObserver {
    cb: (entries: any[], obs: any) => void;
    constructor(cb: (entries: any[], obs: any) => void) {
      this.cb = cb;
      observers.push({ cb });
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  (dom.window as any).ReactNativeWebView = { postMessage: () => undefined };

  dom.window.eval(createInjectionSource(platform, defaults(platform), false));
  (dom.window as any).__socialLiteApply();

  const document = dom.window.document;
  assert.notEqual(displayOf(document.getElementById('friend-post')), 'none');
  assert.equal(displayOf(document.getElementById('nested-after-1')), 'none');
  assert.equal(displayOf(document.getElementById('nested-after-2')), 'none');
  assert.equal(displayOf(document.getElementById('later-section')), 'none');

  // Verify IntersectionObserver still delivers callbacks for elements above the marker
  // while suppressing elements below the marker.
  const delivered: string[] = [];
  new (dom.window as any).IntersectionObserver((entries: any[]) => {
    for (const entry of entries) delivered.push(entry.target.id);
  });
  const registered = observers[observers.length - 1]!;
  registered.cb([
    { target: document.getElementById('friend-post'), isIntersecting: true },
    { target: document.getElementById('nested-after-1'), isIntersecting: true },
  ], registered);
  assert.deepEqual(delivered, ['friend-post']);
  dom.window.close();
});

