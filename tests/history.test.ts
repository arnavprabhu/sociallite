import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { getPlatform } from '../src/platforms';
import { createDefaultAppSettings } from '../src/settings';
import { createInjectionSource } from '../src/webview/injection';

function setup(url: string, html = '<html><body><main><a id="reels-link" href="/reels/123/">Reels</a><a id="dm-reel-link" href="/reel/123/">DM Reel</a><article id="dm">DM content</article></main></body></html>') {
  const platform = getPlatform('instagram');
  const dom = new JSDOM(html, {
    url,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  (dom.window as any).ReactNativeWebView = { postMessage: () => undefined };
  dom.window.eval(createInjectionSource(platform, createDefaultAppSettings().platforms.instagram, false));
  (dom.window as any).__socialLiteApply();
  return dom;
}

test('programmatic SPA navigation cannot push a blocked Reels route and does not pollute history', () => {
  const dom = setup('https://www.instagram.com/');
  const beforeLength = dom.window.history.length;
  dom.window.history.pushState({}, '', '/reels/123/');
  assert.equal(dom.window.location.pathname, '/');
  assert.equal(dom.window.history.length, beforeLength);
  dom.window.close();
});

test('history wrapper preserves the single-DM-reel exception and blocks a second reel', () => {
  const dom = setup('https://www.instagram.com/direct/t/123/');
  dom.window.history.pushState({}, '', '/reel/123/');
  assert.equal(dom.window.location.pathname, '/reel/123/');

  // Same reel query-param replaceState stays allowed
  dom.window.history.replaceState({}, '', '/reel/123/?igsh=abc');
  assert.equal(dom.window.location.pathname, '/reel/123/');

  // Swiping/pushing to a different reel is blocked
  dom.window.history.pushState({}, '', '/reel/999/');
  assert.equal(dom.window.location.pathname, '/reel/123/');
  dom.window.close();
});

test('history wrapper still blocks a plural Reels route from a DM', () => {
  const dom = setup('https://www.instagram.com/direct/t/123/');
  dom.window.history.pushState({}, '', '/reels/123/');
  assert.equal(dom.window.location.pathname, '/direct/t/123/');
  dom.window.close();
});

test('capturing click listener blocks clicks to blocked routes while allowing DM reel links', () => {
  const dom = setup('https://www.instagram.com/direct/t/123/');
  const reelsLink = dom.window.document.getElementById('reels-link')!;
  const blockedEvent = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true });
  reelsLink.dispatchEvent(blockedEvent);
  assert.equal(blockedEvent.defaultPrevented, true);

  const dmReelLink = dom.window.document.getElementById('dm-reel-link')!;
  const allowedEvent = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true });
  dmReelLink.dispatchEvent(allowedEvent);
  assert.equal(allowedEvent.defaultPrevented, false);
  dom.window.close();
});
