import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { getPlatform } from '../src/platforms';
import { createDefaultAppSettings } from '../src/settings';
import { createInjectionSource } from '../src/webview/injection';

function setup() {
  const platform = getPlatform('instagram');
  const settings = createDefaultAppSettings().platforms.instagram;
  const dom = new JSDOM('<html><body><main><article id="ad"><span>Sponsored</span></article></main></body></html>', {
    url: platform.url,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  (dom.window as any).ReactNativeWebView = { postMessage: () => undefined };
  dom.window.eval(createInjectionSource(platform, settings, false));
  (dom.window as any).__socialLiteApply();
  return { dom, settings };
}

function message(settings: Record<string, unknown>, debugOverlay = false) {
  return JSON.stringify({ type: 'sociallite:settings', settings, debugOverlay });
}

test('iOS window postMessage applies settings without reload', () => {
  const { dom, settings } = setup();
  const updated = { ...settings, blockAds: false };
  dom.window.dispatchEvent(new dom.window.MessageEvent('message', { data: message(updated) }));
  assert.notEqual((dom.window.document.getElementById('ad') as HTMLElement).style.display, 'none');
  dom.window.close();
});

test('Android document postMessage applies settings and debug state', () => {
  const { dom, settings } = setup();
  const updated = { ...settings, blockAds: true };
  dom.window.document.dispatchEvent(new dom.window.MessageEvent('message', {
    data: message(updated, true),
  }));
  const ad = dom.window.document.getElementById('ad');
  assert.equal(ad?.getAttribute('data-sociallite-debug-hidden'), 'true');
  assert.ok(dom.window.document.getElementById('sociallite-debug-overlay'));
  dom.window.close();
});
