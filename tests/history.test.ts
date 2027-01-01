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

