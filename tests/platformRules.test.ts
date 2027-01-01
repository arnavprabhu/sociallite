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

