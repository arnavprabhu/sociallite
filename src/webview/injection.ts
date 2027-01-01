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
    defaultTabAttempts: 0,
    lastDefaultTabClickAt: 0,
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

  function isAuthPage() {
    var path = pathNow();
    if (/^\/(accounts|login|auth|challenge)(?:\/|$)/i.test(path)) return true;
    if (document.querySelector && document.querySelector('input[type="password"], input[name="username"], input[name="pass"], a[href*="/accounts/emailsignup"], a[href*="/accounts/login"]')) {
      return true;
    }
    return false;
  }

  function isHome() {
    if (isAuthPage()) return false;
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

  var SINGLE_REEL_RE = /^(?:\/[^/]+)?\/reel(?:\/|$)/;

  var APP_STORE_HOST_RE = /^(apps\.apple\.com|itunes\.apple\.com|play\.google\.com|market\.android\.com)$/i;

  function isBlockedUrl(targetUrl, currentUrl) {
    var target = parseUrl(targetUrl, currentUrl || window.location.href);
    if (!target || (target.protocol !== 'https:' && target.protocol !== 'http:')) return false;
    if (APP_STORE_HOST_RE.test(target.hostname)) return true;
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
      if (rule.allowDmReel && SINGLE_REEL_RE.test(target.pathname)) {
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
    if (SINGLE_REEL_RE.test(targetPath)) {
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

  function hasMedia(el) {
    return !!(el && el.querySelector && el.querySelector('img, video, canvas, picture'));
  }

  function hasPostControls(el) {
    return !!(el && el.querySelector && el.querySelector('button, [role="button"], svg, a[href]'));
  }

  function isForbiddenContainer(el) {
    if (!el || el === document.body || el === document.documentElement) return true;
    var tag = el.tagName;
    if (tag === 'MAIN' || tag === 'NAV' || tag === 'HEADER' || tag === 'FOOTER' || tag === 'HTML' || tag === 'BODY') {
      return true;
    }
    if (el.querySelector && el.querySelector('nav, main, input[type="password"], input[name="username"]')) return true;
    return false;
  }

  function countMediaChildren(el) {
    if (!el || !el.children) return 0;
    var count = 0;
    for (var i = 0; i < el.children.length; i += 1) {
      if (hasMedia(el.children[i])) count += 1;
      if (count >= 2) return count;
    }
    return count;
  }

  /**
   * Finds the enclosing feed post card even when a site (like Instagram mobile
   * web) renders feed items as nested <div>s instead of <article> elements.
   */
  function findPostCard(element) {
    if (!element || !element.closest) return element;
    var semantic = element.closest('article, [role="article"]');
    if (semantic && !isForbiddenContainer(semantic)) return semantic;

    var cursor = element;
    var bestCard = null;
    var steps = 0;
    while (cursor && !isForbiddenContainer(cursor) && steps < 18) {
      steps += 1;
      if (hasMedia(cursor) && hasPostControls(cursor)) {
        // Don't climb into a feed list container that holds multiple post cards.
        if (countMediaChildren(cursor) >= 2 && cursor.children.length >= 2) {
          break;
        }
        bestCard = cursor;
        var parent = cursor.parentElement;
        if (parent && !isForbiddenContainer(parent)) {
          // If the parent has sibling cards that also contain media, cursor IS the card.
          if (countMediaChildren(parent) >= 2) {
            return cursor;
          }
        }
      }
      cursor = cursor.parentElement;
    }
    return bestCard;
  }

  /**
   * Walks up from a bottom-nav link (e.g. a[href="/reels/"]) past single-child
   * wrappers (<div><span><div><a>) until reaching the direct slot child of the
   * multi-icon flex bar so hiding it collapses the slot and re-spaces icons evenly.
   */
  function findNavSlot(element) {
    var cur = element;
    for (var steps = 0; steps < 6 && cur && cur.parentElement && cur.parentElement !== document.body; steps += 1) {
      var parent = cur.parentElement;
      if (parent.children.length >= 3) {
        try {
          var cs = window.getComputedStyle(parent);
          if (cs && cs.display && cs.display.indexOf('flex') !== -1) {
            return cur;
          }
        } catch (error) {
          return cur;
        }
      }
      if (parent.children.length > 1) break;
      cur = parent;
    }
    return null;
  }

  /**
   * Finds the enclosing horizontal stories tray container (around 90-170px tall)
   * on Instagram mobile web — including both "Your story" and friends' stories —
   * without touching the feed below it.
   */
  function findStoryTray(element) {
    var cur = element;
    var best = null;
    for (var steps = 0; steps < 12 && cur && !isForbiddenContainer(cur); steps += 1) {
      if (cur.querySelector && cur.querySelector('article')) break;
      best = cur;
      if (cur.parentElement && cur.parentElement.querySelector && cur.parentElement.querySelector('article')) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return best;
  }

  function targetFor(element, rule) {
    if (!element || !rule.container || !element.closest) return element;
    if (rule.id === 'instagram-reels-navigation') {
      var slot = findNavSlot(element);
      if (slot) return slot;
    }
    if (rule.id === 'instagram-stories') {
      var tray = findStoryTray(element);
      if (tray) return tray;
    }
    try {
      var matched = element.closest(rule.container);
      if (matched) {
        if ((matched.tagName === 'ARTICLE' || matched.getAttribute('role') === 'article') &&
            rule.container.indexOf('li') !== -1 && matched.parentElement) {
          var enclosingLi = matched.parentElement.closest('li');
          if (enclosingLi && !isForbiddenContainer(enclosingLi) && enclosingLi.querySelectorAll('article').length <= 1) {
            return enclosingLi;
          }
        }
        return matched;
      }
    } catch (error) {
      // Fall through to post-card heuristic below.
    }
    if (rule.container.indexOf('article') !== -1) {
      var card = findPostCard(element);
      if (card) return card;
    }
    return element;
  }

  function isHiddenDecoy(el) {
    if (!el || el.nodeType !== 1) return false;
    var inline = el.style;
    if (inline) {
      if (inline.display === 'none' || inline.visibility === 'hidden' || inline.opacity === '0' || inline.fontSize === '0px') {
        return true;
      }
    }
    if (el.getAttribute && el.getAttribute('aria-hidden') === 'true' && el.textContent && el.textContent.length <= 3) {
      // Hidden decoy characters inserted between letters of "Sponsored".
      if (inline && (inline.position === 'absolute' || inline.width === '0px' || inline.height === '0px')) {
        return true;
      }
    }
    try {
      var cs = window.getComputedStyle(el);
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0' || cs.fontSize === '0px')) {
        return true;
      }
    } catch (error) {
      // Ignore computed-style errors on detached nodes.
    }
    return false;
  }

  function visibleTextOf(root) {
    if (!root) return '';
    var parts = [];
    var stack = [root];
    while (stack.length > 0) {
      var current = stack.pop();
      if (!current) continue;
      if (current.nodeType === 3) {
        parts.push(current.nodeValue || '');
      } else if (current.nodeType === 1) {
        if (current !== root && isHiddenDecoy(current)) continue;
        var children = current.childNodes;
        for (var i = children.length - 1; i >= 0; i -= 1) {
          stack.push(children[i]);
        }
      }
    }
    return parts.join('').replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '').replace(/\s+/g, ' ').trim();
  }

  var AD_LABEL_RE = /^(ad|sponsored(\s*[·•\-].*)?|paid partnership(\s+with\s+.+)?|about this ad|ad\s*[·•]\s*.+)$/i;
  var AD_CTA_RE = /^(learn more|shop now|order now|install now|get offer|book now|apply now|get quote|visit site|visit instagram profile|view shop)$/i;

  function applyAdDetect(rule, passTag) {
    if (isAuthPage()) return;
    if (!enabled(rule.setting) || !scopeMatches(rule.scope)) return;
    var onHome = isHome();
    var root = document.querySelector('main') || document.body;
    if (!root) return;

    // 1. Outbound redirect links in home feed posts (regular IG feed posts do not
    // have clickable l.instagram.com external links; profile bios are outside home).
    if (onHome) {
      var adLinks = root.querySelectorAll('a[href*="l.instagram.com"], a[href*="/ads/"], a[href*="ad_id="]');
      for (var linkIndex = 0; linkIndex < adLinks.length; linkIndex += 1) {
        var linkCard = findPostCard(adLinks[linkIndex]);
        if (linkCard) hideElement(linkCard, rule.id + '-link', passTag);
      }
    }

    // 2. Scan compact label & CTA elements to catch split-span obfuscated
    // "Sponsored", "Paid partnership with ...", and ad CTA bars ("Order now",
    // "Learn more", "Shop now", etc.) even inside <div>-based feed cards.
    var candidates = root.querySelectorAll('span, a, div, p, button, [role="button"]');
    for (var i = 0; i < candidates.length; i += 1) {
      var el = candidates[i];
      if (el.closest && el.closest('#sociallite-debug-overlay')) continue;
      var raw = String(el.textContent || '');
      if (!raw || raw.length > 90) continue;
      // Only inspect leaf or shallow inline-span containers (avoid full cards).
      if (el.querySelector && el.querySelector('article, img, video, section, main')) continue;

      var text = el.childElementCount > 0 ? visibleTextOf(el) : raw.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '').replace(/\s+/g, ' ').trim();
      if (!text || text.length > 70) continue;

      if (AD_LABEL_RE.test(text)) {
        var labelCard = findPostCard(el) || targetFor(el, rule);
        if (labelCard) hideElement(labelCard, rule.id + '-label', passTag);
        continue;
      }

      if (onHome && AD_CTA_RE.test(text)) {
        var ctaCard = findPostCard(el);
        if (ctaCard) hideElement(ctaCard, rule.id + '-cta', passTag);
      }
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

  function matchesTabText(candidate, targetLower) {
    if (!candidate || !targetLower) return false;
    var full = String(candidate.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (full === targetLower || full === targetLower + targetLower) return true;
    var vis = visibleTextOf(candidate).toLowerCase();
    if (vis === targetLower || vis === targetLower + targetLower) return true;
    var leaves = candidate.querySelectorAll('span, div');
    for (var i = 0; i < leaves.length; i += 1) {
      if (leaves[i].children.length === 0 && String(leaves[i].textContent || '').trim().toLowerCase() === targetLower) {
        return true;
      }
    }
    return false;
  }

  function applyDefaultTab(rule) {
    if (!enabled(rule.setting) || !scopeMatches(rule.scope)) return;
    if (state.defaultTabAttempts >= 8) return;
    var targetLower = String(rule.tabText || '').toLowerCase();
    var candidates = document.querySelectorAll('a, button, [role="tab"]');
    var following = null;
    var selected = null;
    for (var index = 0; index < candidates.length; index += 1) {
      var candidate = candidates[index];
      var isSelected = candidate.getAttribute('aria-selected') === 'true' || candidate.getAttribute('aria-current') === 'page';
      if (isSelected) selected = candidate;
      if (!following && matchesTabText(candidate, targetLower)) {
        following = candidate;
      }
    }
    if (!following) return;
    if (selected === following) {
      state.defaultTabAttempts = 8;
      return;
    }
    // Only auto-switch when no visible tab is selected or the selected tab is hidden (e.g. "For you").
    var selectedIsVisibleOther =
      selected &&
      !selected.hasAttribute('data-sociallite-hidden') &&
      !(selected.closest && selected.closest('[data-sociallite-hidden]'));
    if (selectedIsVisibleOther) {
      state.defaultTabAttempts = 8;
      return;
    }
    var now = Date.now();
    if (now - state.lastDefaultTabClickAt < 250) return;
    state.lastDefaultTabClickAt = now;
    state.defaultTabAttempts += 1;
    try { following.click(); } catch (error) { /* ignore */ }
    if (state.defaultTabAttempts < 8) {
      setTimeout(schedule, 300);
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

    // Collapse trailing virtualized spacer padding on the feed list so the page
    // cleanly rubber-bands at the caught-up marker instead of scrolling through blank space.
    var feedList = root.querySelector('div[style*="padding-bottom"]');
    if (feedList && feedList.querySelector('article')) {
      feedList.setAttribute('data-sociallite-end-collapsed', 'true');
    }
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
    var toggles = document.querySelectorAll(
      'button.ytm-autonav-toggle-button-container[aria-pressed="true"], ' +
      '.ytp-autonav-toggle-button[aria-checked="true"], ' +
      '[aria-label*="Autoplay is on" i]'
    );
    for (var t = 0; t < toggles.length; t += 1) {
      if (!toggles[t].hasAttribute('data-sociallite-autoplay-disabled')) {
        toggles[t].setAttribute('data-sociallite-autoplay-disabled', 'true');
        try { toggles[t].click(); } catch (error) { /* ignore */ }
      }
    }
  }

  function isInfiniteTarget(target) {
    if (!target || !target.matches) return false;
    if (target.matches('article, [role="listitem"], li')) {
      var root = target.closest('main') || document.body;
      var items = root.querySelectorAll('article, [role="listitem"], li');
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
      '[data-sociallite-rebalance="true"] > *:not([data-sociallite-hidden]) { flex: 1 1 0% !important; display: flex !important; justify-content: center !important; } ' +
      '[data-sociallite-end-collapsed="true"] { padding-bottom: 0px !important; } ' +
      'html[data-sociallite-yt-home-hidden="true"] ytm-rich-grid-renderer, html[data-sociallite-yt-home-hidden="true"] ytm-continuation-item-renderer, html[data-sociallite-yt-home-hidden="true"] ytm-feed-filter-chip-bar-renderer { display: none !important; }';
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
      state.defaultTabAttempts = 0;
      state.lastDefaultTabClickAt = 0;
      document.documentElement.removeAttribute('data-sociallite-feed-ended');
    }

    state.passId += 1;
    var passTag = String(state.passId);
    if (config.platformId === 'youtube' && isHome() && enabled('hideHomeRecommendations') && !state.debugOverlay) {
      document.documentElement.setAttribute('data-sociallite-yt-home-hidden', 'true');
    } else {
      document.documentElement.removeAttribute('data-sociallite-yt-home-hidden');
    }
    var textEntries = collectTextNodes();

    for (var regularIndex = 0; regularIndex < config.rules.length; regularIndex += 1) {
      var regularRule = config.rules[regularIndex];
      if (!regularRule.mode || regularRule.mode === 'hide' || regularRule.mode === 'hide-feed') {
        applyRegularRule(regularRule, textEntries, passTag);
      } else if (regularRule.mode === 'ad-detect') {
        applyAdDetect(regularRule, passTag);
      }
    }
    for (var index = 0; index < config.rules.length; index += 1) {
      var rule = config.rules[index];
      if (rule.mode === 'default-tab') applyDefaultTab(rule);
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

  var APP_UPSELL_TEXT_RE = /((use|get|open|install|download|try|switch to|continue (?:in|on))\s+(?:the\s+)?(?:instagram|youtube|linkedin|x)?\s*app\b|\bopen instagram\b|\binstall instagram\b|\bget the full (?:linkedin )?experience\b|\bsee more in the app\b|\bbest experienced in the app\b|\bopen in the app\b)/i;
  var APP_UPSELL_BTN_RE = /^(use the app|try the app|open app|open in app|get the app|install app|install instagram|use the instagram app|get the instagram app|switch to the app|continue in app|continue in the app|open instagram|get instagram|download the app)$/i;
  var APP_UPSELL_DISMISS_RE = /^(not now|continue on web|stay on web|continue in browser|no thanks|maybe later|dismiss|close)$/i;

  function isAppStoreLink(el) {
    var href = el && el.getAttribute ? String(el.getAttribute('href') || '') : '';
    if (!href) return false;
    if (/^(instagram|itms-apps|itms-appss|market|intent):/i.test(href)) return true;
    return /apps\.apple\.com|itunes\.apple\.com|play\.google\.com|instagram\.com\/download/i.test(href);
  }

  function isSiteChrome(el) {
    if (!el || !el.querySelector) return false;
    var tag = el.tagName;
    if (tag === 'HEADER' || tag === 'NAV' || tag === 'YTM-MOBILE-TOPBAR-RENDERER' || tag === 'YTM-PIVOT-BAR-RENDERER') {
      return true;
    }
    return !!(
      el.querySelector('a[href="/direct/inbox/"]') ||
      el.querySelector('a[href="/"]') ||
      el.querySelector('yt-searchbox, ytm-home-logo, input[type="search"], button[aria-label="Search"], button[aria-label="Search YouTube"]')
    );
  }

  function suppressAppUpsells(passTag) {
    // 1. Auto-dismiss and hide "Install / Use the Instagram app" modal dialogs & bottom sheets.
    var dialogs = document.querySelectorAll('[role="dialog"], [aria-modal="true"]');
    for (var d = 0; d < dialogs.length; d += 1) {
      var dialog = dialogs[d];
      if (!dialog || (dialog.closest && dialog.closest('#sociallite-debug-overlay'))) continue;
      // Never touch login, 2FA, or post/DM composer dialogs.
      if (dialog.querySelector('input[type="password"], input[name="username"], textarea')) continue;

      var dialogText = String(dialog.textContent || '').replace(/\s+/g, ' ').trim();
      var hasStoreLink = false;
      var dialogLinks = dialog.querySelectorAll('a[href]');
      for (var dl = 0; dl < dialogLinks.length; dl += 1) {
        if (isAppStoreLink(dialogLinks[dl])) {
          hasStoreLink = true;
          break;
        }
      }
      if (!hasStoreLink && !APP_UPSELL_TEXT_RE.test(dialogText)) continue;

      // Click "Not now" / "Continue on web" / Close once so React cleanly unlocks body scroll.
      var actions = dialog.querySelectorAll('button, [role="button"], a');
      for (var a = 0; a < actions.length; a += 1) {
        var action = actions[a];
        var label = String(action.textContent || '').replace(/\s+/g, ' ').trim();
        var aria = String(action.getAttribute('aria-label') || '').trim();
        if (APP_UPSELL_DISMISS_RE.test(label) || /^close$/i.test(aria)) {
          if (!action.hasAttribute('data-sociallite-dismissed')) {
            action.setAttribute('data-sociallite-dismissed', 'true');
            try { action.click(); } catch (error) { /* ignore */ }
          }
          break;
        }
      }

      // Also hide the dialog (and its fixed backdrop wrapper if it only wraps this dialog).
      var hideTarget = dialog;
      var parent = dialog.parentElement;
      if (parent && parent !== document.body && parent !== document.documentElement && parent.children.length <= 2) {
        try {
          var pcs = window.getComputedStyle(parent);
          if (pcs && (pcs.position === 'fixed' || pcs.position === 'absolute') && !isSiteChrome(parent)) {
            hideTarget = parent;
          }
        } catch (error) { /* ignore */ }
      }
      hideElement(hideTarget, 'app-upsell-modal', passTag);
      if (document.body && document.body.style.overflow === 'hidden') {
        document.body.style.removeProperty('overflow');
      }
      if (document.documentElement && document.documentElement.style.overflow === 'hidden') {
        document.documentElement.style.removeProperty('overflow');
      }
    }

    // 2. Hide fixed/sticky "Use the app" / "Open app" / "Install Instagram" banners.
    var controls = document.querySelectorAll('button, a, [role="button"]');
    for (var b = 0; b < controls.length; b += 1) {
      var ctrl = controls[b];
      if (!ctrl || (ctrl.closest && ctrl.closest('#sociallite-debug-overlay'))) continue;
      if (ctrl.closest && ctrl.closest('article')) continue;
      var btnText = String(ctrl.textContent || '').replace(/\s+/g, ' ').trim();
      var matchesBtn = APP_UPSELL_BTN_RE.test(btnText) || isAppStoreLink(ctrl);
      if (!matchesBtn) continue;

      var cur = ctrl;
      var banner = null;
      var inlineUpsell = null;
      var hitSiteChrome = false;
      for (var up = 0; up < 7 && cur && cur !== document.body && cur !== document.documentElement; up += 1) {
        if (isSiteChrome(cur)) {
          hitSiteChrome = true;
          break;
        }
        if (cur.tagName === 'MAIN' || cur.tagName === 'NAV') break;
        if (cur.querySelector && cur.querySelector('[role="listitem"], article')) break;
        var curText = String(cur.textContent || '').replace(/\s+/g, ' ').trim();
        if (curText.length <= 160 && APP_UPSELL_TEXT_RE.test(curText)) {
          try {
            var curRect = cur.getBoundingClientRect();
            if (curRect.height < 260) {
              inlineUpsell = cur;
            }
          } catch (error) { /* ignore */ }
        }
        try {
          var cs = window.getComputedStyle(cur);
          if (cs && (cs.position === 'fixed' || cs.position === 'sticky')) {
            var rect = cur.getBoundingClientRect();
            if (rect.height === 0 || rect.height < 260) {
              banner = cur;
            }
            break;
          }
        } catch (error) {
          break;
        }
        cur = cur.parentElement;
      }
      if (banner) {
        hideElement(banner, 'app-upsell-banner', passTag);
      } else if (inlineUpsell) {
        hideElement(inlineUpsell, 'app-upsell-banner', passTag);
      } else if (hitSiteChrome || isAppStoreLink(ctrl)) {
        hideElement(ctrl, 'app-upsell-link', passTag);
      }
    }
  }

    suppressAppUpsells(passTag);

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
    state.defaultTabAttempts = 0;
    state.lastDefaultTabClickAt = 0;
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
    // When Block Post Search is enabled on Instagram, tapping the Explore/Search
    // magnifying-glass tab goes straight to account search (/explore/search/)
    // instead of the Explore post grid.
    if (config.platformId === 'instagram' && enabled('blockPostSearch') && url && sameSite(url) && /^\/explore\/?$/.test(url.pathname)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      window.location.assign('/explore/search/');
      return;
    }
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

  var scrollScanTimer = null;
  document.addEventListener('scroll', function (event) {
    if (scrollScanTimer === null) {
      scrollScanTimer = setTimeout(function () {
        scrollScanTimer = null;
        schedule();
      }, 180);
    }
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

  // Suppress intersection-driven infinite loading when:
  // - home feed has reached the caught-up marker (only at/after the marker),
  // - home recommendations or the entire home feed are hidden (prevents
  //   continuation spinners like ytm-continuation-item-renderer from looping),
  // - or endless scroll is blocked.
  var NativeIntersectionObserver = window.IntersectionObserver;
  if (NativeIntersectionObserver && !window.__socialLiteNativeIntersectionObserver) {
    window.__socialLiteNativeIntersectionObserver = NativeIntersectionObserver;
    window.IntersectionObserver = function (callback, options) {
      return new NativeIntersectionObserver(function (entries, observer) {
        if (isHome() && (enabled('hideFeed') || (config.platformId === 'youtube' && enabled('hideHomeRecommendations')))) {
          var nonContinuation = [];
          for (var c = 0; c < entries.length; c += 1) {
            var tgt = entries[c].target;
            if (tgt && tgt.closest && (tgt.closest('ytm-continuation-item-renderer') || tgt.closest('ytm-rich-grid-renderer') || tgt.closest('[data-sociallite-hidden]'))) {
              continue;
            }
            nonContinuation.push(entries[c]);
          }
          if (nonContinuation.length === 0) return;
          callback(nonContinuation, observer);
          return;
        }
        if (config.platformId === 'youtube' && enabled('hideEndScreenSuggestions')) {
          var watchAllowed = [];
          for (var w = 0; w < entries.length; w += 1) {
            var wtgt = entries[w].target;
            if (wtgt && wtgt.closest && wtgt.closest('ytm-single-column-watch-next-results-renderer ytm-continuation-item-renderer')) {
              continue;
            }
            watchAllowed.push(entries[w]);
          }
          if (watchAllowed.length === 0) return;
          entries = watchAllowed;
        }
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
    characterData: true,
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
    state.defaultTabAttempts = 0;
    state.lastDefaultTabClickAt = 0;
    applyRules();
  };

  if (config.platformId === 'youtube' && isHome() && enabled('hideHomeRecommendations') && !state.debugOverlay) {
    document.documentElement.setAttribute('data-sociallite-yt-home-hidden', 'true');
  }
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
