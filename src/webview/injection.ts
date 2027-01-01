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

  function parseUrl(value, base) {
    try {
      return new URL(value, base || window.location.href);
    } catch (error) {
      return null;
    }
  }

  function normalizedHost(hostname) {
    return String(hostname || '').toLowerCase().replace(/^(www\.|m\.|mobile\.|web\.)/, '');
  }

  function sameSite(url) {
    return normalizedHost(url.hostname) === normalizedHost(config.platformOrigin);
  }

  function isBlockedUrl(targetUrl, currentUrl) {
    var target = parseUrl(targetUrl, currentUrl || window.location.href);
    if (!target || (target.protocol !== 'https:' && target.protocol !== 'http:')) return false;
    if (!sameSite(target)) return false;
    var current = parseUrl(currentUrl || window.location.href);
    var currentPath = current ? current.pathname : pathNow();
    var normalizedTarget = normalizePathname(target.pathname);

    for (var index = 0; index < config.routes.length; index += 1) {
      var rule = config.routes[index];
      if (!enabled(rule.setting)) continue;
      var regex;
      try {
        regex = new RegExp(rule.pattern);
      } catch (error) {
        continue;
      }
      if (!regex.test(target.pathname)) continue;
      if (rule.allowDmReel && /^\/reel(?:\/|$)/.test(target.pathname)) {
        var fromDm = /^\/direct(?:\/|$)/.test(currentPath);
        var sameAuthorizedReel =
          state.allowedDmReelPath !== null &&
          normalizedTarget === normalizePathname(state.allowedDmReelPath);
        if (fromDm || sameAuthorizedReel) {
          continue;
        }
      }
      return true;
    }
    return false;
  }

  function updateDmReelAuthorization(targetUrl, previousUrl) {
    var target = parseUrl(targetUrl, previousUrl || window.location.href);
    var previous = parseUrl(previousUrl || window.location.href);
    if (!target || !sameSite(target)) {
      state.allowedDmReelPath = null;
      return;
    }
    var targetPath = target.pathname;
    var normalizedTarget = normalizePathname(targetPath);
    var previousPath = previous ? previous.pathname : pathNow();
    if (/^\/reel(?:\/|$)/.test(targetPath)) {
      if (/^\/direct(?:\/|$)/.test(previousPath) ||
          (state.allowedDmReelPath !== null &&
            normalizedTarget === normalizePathname(state.allowedDmReelPath))) {
        state.allowedDmReelPath = normalizedTarget;
      }
    } else {
      state.allowedDmReelPath = null;
    }
  }

  function matchesAny(text, patterns) {
    if (!patterns) return false;
    for (var index = 0; index < patterns.length; index += 1) {
      try {
        if (new RegExp(patterns[index], 'i').test(text)) return true;
      } catch (error) {
        // A bad rule should not prevent the rest of the page from working.
      }
    }
    return false;
  }

  function collectTextNodes() {
    if (!document.body) return [];
    var walker = document.createTreeWalker(document.body, 4, null);
    var result = [];
    var node;
    while ((node = walker.nextNode())) {
      var parent = node.parentElement;
      if (!parent || !parent.closest) continue;
      if (parent.closest('script, style, #sociallite-debug-overlay, [data-sociallite-debug-overlay]')) continue;
      var text = String(node.nodeValue || '').trim();
      if (!text) continue;
      result.push({ node: node, parent: parent, text: text });
    }
    return result;
  }

  function targetFor(element, rule) {
    if (!element || !rule.container || !element.closest) return element;
    try {
      return element.closest(rule.container) || element;
    } catch (error) {
      return element;
    }
  }

  function restoreDisplay(element) {
    var originalDisplay = element.getAttribute('data-sociallite-original-display') || '';
    var priority = element.getAttribute('data-sociallite-original-display-priority') || '';
    if (originalDisplay) {
      element.style.setProperty('display', originalDisplay, priority);
    } else {
      element.style.removeProperty('display');
    }
  }

  function hideElement(element, ruleId, passTag) {
    if (!element || element === document.body || element === document.documentElement) return;
    if (element.closest && element.closest('#sociallite-debug-overlay')) return;

    var alreadyHidden = element.hasAttribute('data-sociallite-hidden');
    if (!alreadyHidden) {
      var originalDisplay = element.style.display || '';
      element.setAttribute('data-sociallite-original-display', originalDisplay);
      element.setAttribute('data-sociallite-original-display-priority', element.style.getPropertyPriority('display'));
      element.setAttribute('data-sociallite-hidden', ruleId);
    } else if (element.getAttribute('data-sociallite-pass') !== passTag) {
      element.setAttribute('data-sociallite-hidden', ruleId);
    }
    element.setAttribute('data-sociallite-pass', passTag);

    if (state.debugOverlay) {
      if (element.getAttribute('data-sociallite-debug-hidden') !== 'true') {
        element.setAttribute('data-sociallite-debug-hidden', 'true');
        restoreDisplay(element);
      }
    } else {
      if (element.hasAttribute('data-sociallite-debug-hidden')) {
        element.removeAttribute('data-sociallite-debug-hidden');
      }
      if (element.style.display !== 'none' || element.style.getPropertyPriority('display') !== 'important') {
        element.style.setProperty('display', 'none', 'important');
      }
    }
  }

  function restoreStaleHidden(passTag) {
    var elements = document.querySelectorAll('[data-sociallite-hidden]');
    for (var index = 0; index < elements.length; index += 1) {
      var element = elements[index];
      if (element.getAttribute('data-sociallite-pass') === passTag) continue;
      restoreDisplay(element);
      element.removeAttribute('data-sociallite-hidden');
      element.removeAttribute('data-sociallite-pass');
      element.removeAttribute('data-sociallite-original-display');
      element.removeAttribute('data-sociallite-original-display-priority');
      element.removeAttribute('data-sociallite-debug-hidden');
    }
  }

  function updateRebalance() {
    var existing = document.querySelectorAll('[data-sociallite-rebalance]');
    for (var index = 0; index < existing.length; index += 1) {
      existing[index].removeAttribute('data-sociallite-rebalance');
    }
    if (config.platformId !== 'instagram' || !enabled('blockReels')) return;

    var hiddenNavItems = document.querySelectorAll('[data-sociallite-hidden="instagram-reels-navigation"]');
    for (var itemIndex = 0; itemIndex < hiddenNavItems.length; itemIndex += 1) {
      var parent = hiddenNavItems[itemIndex].parentElement;
      if (parent && parent !== document.body && parent !== document.documentElement) {
        parent.setAttribute('data-sociallite-rebalance', 'true');
      }
    }
  }

  function applyDefaultTab(rule) {
    if (!enabled(rule.setting) || !scopeMatches(rule.scope) || state.defaultTabClicked) return;
    var candidates = document.querySelectorAll('a, button, [role="tab"]');
    var following = null;
    var selected = null;
    for (var index = 0; index < candidates.length; index += 1) {
      var candidate = candidates[index];
      var text = String(candidate.textContent || '').trim().toLowerCase();
      if (text !== String(rule.tabText || '').toLowerCase()) continue;
      if (!following) following = candidate;
      if (candidate.getAttribute('aria-selected') === 'true' || candidate.getAttribute('aria-current') === 'page') {
        selected = candidate;
      }
    }
    if (following && selected !== following) {
      state.defaultTabClicked = true;
      following.click();
    }
  }

  function applyRegularRule(rule, textEntries, passTag) {
    if (!enabled(rule.setting) || !scopeMatches(rule.scope)) return;
    if (rule.selectors) {
      for (var selectorIndex = 0; selectorIndex < rule.selectors.length; selectorIndex += 1) {
        var elements;
        try {
          elements = document.querySelectorAll(rule.selectors[selectorIndex]);
        } catch (error) {
          continue;
        }
        for (var elementIndex = 0; elementIndex < elements.length; elementIndex += 1) {
          var element = elements[elementIndex];
          if (rule.has) {
            try {
              if (!element.querySelector(rule.has)) continue;
            } catch (error) {
              continue;
            }
          }
          if (rule.notHas) {
            try {
              if (element.querySelector(rule.notHas)) continue;
            } catch (error) {
              continue;
            }
          }
          hideElement(targetFor(element, rule), rule.id, passTag);
        }
      }
    }
    if (rule.textPatterns) {
      for (var nodeIndex = 0; nodeIndex < textEntries.length; nodeIndex += 1) {
        var entry = textEntries[nodeIndex];
        if (!matchesAny(entry.text, rule.textPatterns)) continue;
        hideElement(targetFor(entry.parent, rule), rule.id, passTag);
      }
    }
  }

  function normalizeUsername(value) {
    return String(value || '').trim().replace(/^@+/, '').replace(/\/+$/, '').toLowerCase();
  }

  function postUsername(post, accountSelector) {
    var links;
    try {
      links = post.querySelectorAll(accountSelector || 'a[href]');
    } catch (error) {
      return null;
    }
    var reserved = {
      p: true, reel: true, reels: true, explore: true, search: true,
      direct: true, stories: true, story: true, saved: true,
      notifications: true, profile: true, accounts: true, login: true,
      auth: true, settings: true, about: true, privacy: true, terms: true,
      download: true, app: true, api: true, graphql: true, tags: true,
      hashtag: true, challenges: true
    };
    for (var index = 0; index < links.length; index += 1) {
      var raw = links[index].getAttribute('href');
      if (!raw || /^(javascript|mailto|tel):/i.test(raw)) continue;
      var url = parseUrl(raw);
      if (!url || !sameSite(url)) continue;
      var pieces = url.pathname.split('/');
      var username = normalizeUsername(pieces[1]);
      if (!username || reserved[username]) continue;
      return username;
    }
    return null;
  }

  function applyFavorites(rule, passTag) {
    if (!enabled(rule.setting) || !scopeMatches(rule.scope)) return;
    var favorites = arrayValue(rule.listKey).map(normalizeUsername);
    var posts;
    try {
      posts = document.querySelectorAll((rule.selectors && rule.selectors[0]) || 'article');
    } catch (error) {
      return;
    }
    for (var index = 0; index < posts.length; index += 1) {
      var post = posts[index];
      var username = postUsername(post, rule.accountSelector);
      if (!username || favorites.indexOf(username) === -1) {
        hideElement(post, rule.id, passTag);
      }
    }
  }

  function applyEndFeed(rule, textEntries, passTag) {
    if (!enabled(rule.setting) || !scopeMatches(rule.scope)) {
      state.feedEnded = false;
      state.feedEndMarker = null;
      document.documentElement.removeAttribute('data-sociallite-feed-ended');
      return;
    }
    var marker = null;
    for (var index = 0; index < textEntries.length; index += 1) {
      if (matchesAny(textEntries[index].text, rule.endMarkers)) {
        marker = textEntries[index].parent;
        break;
      }
    }
    if (!marker) {
      state.feedEnded = false;
      state.feedEndMarker = null;
      document.documentElement.removeAttribute('data-sociallite-feed-ended');
      return;
    }

    state.feedEnded = true;
    state.feedEndMarker = marker;
    document.documentElement.setAttribute('data-sociallite-feed-ended', 'true');

    // Walk upward from the caught-up marker to <main> (or document.body),
    // hiding all following element siblings at EVERY nesting level. This works
    // whether feed cards are direct children of <main> or nested inside React
    // wrapper divs.
    var root = marker.closest('main') || document.body;
    var cursor = marker;
    while (cursor && cursor !== root && cursor !== document.body && cursor !== document.documentElement) {
      var sibling = cursor.nextElementSibling;
      while (sibling) {
        hideElement(sibling, rule.id + '-after-end', passTag);
        sibling = sibling.nextElementSibling;
      }
      cursor = cursor.parentElement;
    }

    // Also catch loading placeholders nested inside the same container as the marker.
    for (var nodeIndex = 0; nodeIndex < textEntries.length; nodeIndex += 1) {
      var entry = textEntries[nodeIndex];
      if (!/^(loading|loading more|more posts)$/i.test(entry.text)) continue;
      if ((marker.compareDocumentPosition(entry.parent) & 4) === 0) continue;
      var container = entry.parent.closest('div, li, [role="listitem"]') || entry.parent;
      hideElement(container, rule.id + '-loading-after-end', passTag);
    }
  }

  function applyInfiniteScroll(rule, textEntries, passTag) {
    if (!enabled(rule.setting)) return;
    for (var index = 0; index < textEntries.length; index += 1) {
      var entry = textEntries[index];
      if (!/^(loading|loading more|more posts)$/i.test(entry.text)) continue;
      hideElement(entry.parent.closest('div, li, [role="listitem"]') || entry.parent, rule.id, passTag);
    }
  }

  function applyAutoplay() {
    if (!enabled('blockAutoplay')) return;
    var videos = document.querySelectorAll('video');
    for (var index = 0; index < videos.length; index += 1) {
      videos[index].removeAttribute('autoplay');
      videos[index].autoplay = false;
    }
  }

  function isInfiniteTarget(target) {
    if (!target || !target.matches) return false;
    if (target.matches('article, [role="listitem"], li, shreddit-post')) {
      var root = target.closest('main') || document.body;
      var items = root.querySelectorAll('article, [role="listitem"], li, shreddit-post');
      return items.length > 0 && items[items.length - 1] === target;
    }
    var text = String(target.textContent || '').trim();
    return /^(loading|loading more|more posts)$/i.test(text) && target.childElementCount < 3;
  }

  function isAfterFeedEnd(target) {
    if (!state.feedEndMarker || !target) return false;
    if (target.hasAttribute && target.hasAttribute('data-sociallite-hidden')) return true;
    if (target.closest && target.closest('[data-sociallite-hidden]')) return true;
    try {
      return (state.feedEndMarker.compareDocumentPosition(target) & 4) !== 0;
    } catch (error) {
      return false;
    }
  }

  function updateDebugOverlay() {
    var overlay = document.getElementById('sociallite-debug-overlay');
    if (!state.debugOverlay) {
      if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
      return;
    }
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'sociallite-debug-overlay';
      overlay.setAttribute('data-sociallite-debug-overlay', 'true');
      overlay.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;padding:6px 9px;border-radius:7px;background:rgba(0,0,0,.85);color:#fff;font:12px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;pointer-events:none;';
      (document.body || document.documentElement).appendChild(overlay);
    }
    var count = document.querySelectorAll('[data-sociallite-hidden]').length;
    var label = 'SocialLite debug: ' + count + ' hidden';
    if (overlay.textContent !== label) overlay.textContent = label;
  }

  function ensureStyle() {
    if (document.getElementById('sociallite-injected-style')) return;
    var style = document.createElement('style');
    style.id = 'sociallite-injected-style';
    style.textContent =
      '[data-sociallite-hidden]:not([data-sociallite-debug-hidden="true"]) { display: none !important; } ' +
      '[data-sociallite-debug-hidden="true"] { outline: 3px solid #FF3B30 !important; opacity: .45 !important; position: relative !important; } ' +
      '[data-sociallite-debug-hidden="true"]::before { content: attr(data-sociallite-hidden); position: absolute; top: 2px; left: 2px; z-index: 2147483646; padding: 1px 4px; border-radius: 3px; background: rgba(255,59,48,.9); color: #fff; font: 10px/1.3 -apple-system, sans-serif; pointer-events: none; } ' +
      '[data-sociallite-rebalance="true"] { display: flex !important; justify-content: space-evenly !important; align-items: center !important; } ' +
      '[data-sociallite-rebalance="true"] > *:not([data-sociallite-hidden]) { flex: 1 1 0% !important; }';
    (document.head || document.documentElement).appendChild(style);
  }

  function sendToNative(message) {
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(JSON.stringify(message));
    }
  }

  function notifyRoute() {
    if (state.lastNotifiedUrl === window.location.href) return;
    state.lastNotifiedUrl = window.location.href;
    sendToNative({ type: 'sociallite:route', url: window.location.href });
  }

  function schedule() {
    if (state.scheduleTimer !== null) return;
    state.scheduleTimer = setTimeout(function () {
      state.scheduleTimer = null;
      applyRules();
    }, 25);
  }

  function applyRules() {
    if (!document.body) return;
    var path = pathNow();
    if (path !== state.lastPath) {
      state.lastPath = path;
      state.feedEnded = false;
      state.feedEndMarker = null;
      state.defaultTabClicked = false;
      document.documentElement.removeAttribute('data-sociallite-feed-ended');
    }

    state.passId += 1;
    var passTag = String(state.passId);
    var textEntries = collectTextNodes();

    for (var index = 0; index < config.rules.length; index += 1) {
      var rule = config.rules[index];
      if (rule.mode === 'default-tab') applyDefaultTab(rule);
    }
    for (var regularIndex = 0; regularIndex < config.rules.length; regularIndex += 1) {
      var regularRule = config.rules[regularIndex];
      if (!regularRule.mode || regularRule.mode === 'hide' || regularRule.mode === 'hide-feed') {
        applyRegularRule(regularRule, textEntries, passTag);
      }
    }
    for (var favoriteIndex = 0; favoriteIndex < config.rules.length; favoriteIndex += 1) {
      var favoriteRule = config.rules[favoriteIndex];
      if (favoriteRule.mode === 'favorites-only') applyFavorites(favoriteRule, passTag);
    }
    for (var endIndex = 0; endIndex < config.rules.length; endIndex += 1) {
      var endRule = config.rules[endIndex];
      if (endRule.mode === 'end-feed') applyEndFeed(endRule, textEntries, passTag);
    }
    for (var infiniteIndex = 0; infiniteIndex < config.rules.length; infiniteIndex += 1) {
      var infiniteRule = config.rules[infiniteIndex];
      if (infiniteRule.mode === 'infinite-scroll') applyInfiniteScroll(infiniteRule, textEntries, passTag);
    }

    restoreStaleHidden(passTag);
    updateRebalance();
    applyAutoplay();
    updateDebugOverlay();
    notifyRoute();
  }

  function receiveMessage(event) {
    if (typeof event.data !== 'string') return;
    var message;
    try {
      message = JSON.parse(event.data);
    } catch (error) {
      return;
    }
    if (!message || message.type !== 'sociallite:settings') return;
    state.settings = message.settings || state.settings;
    state.debugOverlay = !!message.debugOverlay;
    state.defaultTabClicked = false;
    applyRules();
  }

  // Native postMessage is dispatched on window on iOS and document on Android.
  window.addEventListener('message', receiveMessage);
  document.addEventListener('message', receiveMessage);

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (target && target.nodeType !== 1) target = target.parentElement;
    if (!target || !target.closest) return;
    var anchor = target.closest('a[href]');
    if (!anchor) return;
    var href = anchor.getAttribute('href');
    if (!href || /^(javascript|mailto|tel):/i.test(href)) return;
    var url = parseUrl(anchor.href || href);
    if (url && isBlockedUrl(url.href)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (url) {
      updateDmReelAuthorization(url.href, window.location.href);
    }
  }, true);

  document.addEventListener('ended', function (event) {
    if (enabled('blockAutoplay') && event.target && event.target.tagName === 'VIDEO') {
      event.stopImmediatePropagation();
    }
  }, true);

  document.addEventListener('scroll', function (event) {
    if (!isHome()) return;
    if (!state.feedEnded && !enabled('blockEndlessScroll')) return;
    var target = event.target;
    var nearBottom = false;
    if (!target || target === document || target === document.documentElement || target === document.body) {
      nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80;
    } else if (typeof target.scrollTop === 'number' && typeof target.clientHeight === 'number' && typeof target.scrollHeight === 'number') {
      nearBottom = target.scrollTop + target.clientHeight >= target.scrollHeight - 80;
    }
    if (nearBottom) event.stopImmediatePropagation();
  }, true);

  // Suppress intersection-driven infinite loading only for elements at/after
  // the feed-end marker (preserving lazy-loaded media above the marker), or at
  // the final loading sentinel when endless scroll is blocked.
  var NativeIntersectionObserver = window.IntersectionObserver;
  if (NativeIntersectionObserver && !window.__socialLiteNativeIntersectionObserver) {
    window.__socialLiteNativeIntersectionObserver = NativeIntersectionObserver;
    window.IntersectionObserver = function (callback, options) {
      return new NativeIntersectionObserver(function (entries, observer) {
        if (isHome() && state.feedEnded) {
          var allowed = [];
          for (var i = 0; i < entries.length; i += 1) {
            var entry = entries[i];
            if (isAfterFeedEnd(entry.target) || isInfiniteTarget(entry.target)) continue;
            allowed.push(entry);
          }
          if (allowed.length === 0) return;
          callback(allowed, observer);
          return;
        }
        if (isHome() && enabled('blockEndlessScroll')) {
          var filtered = [];
          var passTag = String(state.passId || 1);
          for (var index = 0; index < entries.length; index += 1) {
            if (entries[index].isIntersecting && isInfiniteTarget(entries[index].target)) {
              hideElement(entries[index].target, 'infinite-scroll-sentinel', passTag);
              continue;
            }
            filtered.push(entries[index]);
          }
          if (filtered.length === 0) return;
          callback(filtered, observer);
          return;
        }
        callback(entries, observer);
      }, options);
    };
    window.IntersectionObserver.prototype = NativeIntersectionObserver.prototype;
  }

  function wrapHistory(method) {
    var original = window.history[method];
    if (typeof original !== 'function' || original.__socialLiteWrapped) return;
    var wrapped = function () {
      var previousUrl = window.location.href;
      var candidate = arguments.length >= 3 && arguments[2] != null ? String(arguments[2]) : null;
      if (candidate !== null) {
        var resolved = parseUrl(candidate, previousUrl);
        if (resolved && isBlockedUrl(resolved.href, previousUrl)) {
          return undefined;
        }
      }
      var result = original.apply(this, arguments);
      updateDmReelAuthorization(window.location.href, previousUrl);
      notifyRoute();
      schedule();
      return result;
    };
    wrapped.__socialLiteWrapped = true;
    window.history[method] = wrapped;
  }
  wrapHistory('pushState');
  wrapHistory('replaceState');
  window.addEventListener('popstate', function () {
    updateDmReelAuthorization(window.location.href, state.lastNotifiedUrl || window.location.href);
    notifyRoute();
    schedule();
  });
  window.addEventListener('hashchange', function () { notifyRoute(); schedule(); });

  var observer = new MutationObserver(function (mutations) {
    var onlyDebug = mutations.every(function (mutation) {
      var target = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
      return target && target.closest && target.closest('#sociallite-debug-overlay');
    });
    if (onlyDebug) return;
    schedule();
  });
  observer.observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['href', 'aria-label', 'class', 'role']
  });

  function start() {
    if (state.started) return;
    state.started = true;
    ensureStyle();
    applyRules();
  }

  window.__socialLiteApply = applyRules;
  window.__socialLiteUpdate = function (settings, debugOverlay) {
    state.settings = settings || state.settings;
    state.debugOverlay = !!debugOverlay;
    state.defaultTabClicked = false;
    applyRules();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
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
