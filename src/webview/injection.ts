import type { PlatformDefinition, PlatformSettings } from '../types';

/**
 * This source is injected before the site's own scripts. It is intentionally
 * self-contained: the WebView must not depend on a bundle or network request.
 */
const browserSource = String.raw`
  var state = {
    settings: config.settings || {},
    debugOverlay: !!config.debugOverlay,
    scheduleTimer: null,
    started: false,
    feedEnded: false,
    feedEndMarker: null,
    lastPath: '',
    lastNotifiedUrl: '',
    allowedDmReelPath: null,
    defaultTabClicked: false,
    passId: 0
  };

  function enabled(key) {
    return state.settings[key] === true;
  }

  function arrayValue(key) {
    var value = state.settings[key];
    return Array.isArray(value) ? value : [];
  }

  function pathNow() {
    return window.location.pathname || '/';
  }

  function normalizePathname(pathname) {
    if (!pathname || pathname === '/') return '/';
    return String(pathname).replace(/\/+$/, '') || '/';
  }

  function isHome() {
    var path = pathNow();
    return path === '/' || path === '/home' || path === '/feed' || path === '/feed/';
  }

  function scopeMatches(scope) {
    if (!scope || scope === 'all') return true;
    if (scope === 'home') return isHome();
    if (scope === 'explore') {
      var path = pathNow();
      return path.indexOf('/explore') === 0 || path.indexOf('/search') === 0;
    }
    return true;
  }

`;

export function createInjectionSource(
  platform: PlatformDefinition,
  settings: PlatformSettings,
  debugOverlay: boolean,
): string {
  const config = {
    platformId: platform.id,
    platformOrigin: new URL(platform.origin).hostname,
    rules: platform.rules,
    routes: platform.routes,
    settings,
    debugOverlay,
  };

  return `(function () {
  'use strict';
  var config = ${JSON.stringify(config)};
  if (window.__socialLiteInstalled) {
    if (window.__socialLiteUpdate) window.__socialLiteUpdate(config.settings, config.debugOverlay);
    return;
  }
  window.__socialLiteInstalled = true;
${browserSource}
})();
true;`;
}
