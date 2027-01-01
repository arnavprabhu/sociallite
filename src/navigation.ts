import { isEnabled } from './settings';
import type { PlatformDefinition, PlatformSettings, RouteRule } from './types';

function parseUrl(value: string, base?: string): URL | null {
  try {
    return base ? new URL(value, base) : new URL(value);
  } catch {
    return null;
  }
}

function normalizedHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^(www\.|m\.|mobile\.|web\.)/, '');
}

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

function isPlatformUrl(platform: PlatformDefinition, url: URL): boolean {
  const expected = normalizedHost(new URL(platform.origin).hostname);
  return normalizedHost(url.hostname) === expected;
}

export function isDmThread(url: string): boolean {
  const parsed = parseUrl(url);
  return !!parsed && /^\/direct(?:\/|$)/.test(parsed.pathname);
}

const SINGLE_REEL_RE = /^(?:\/[^/]+)?\/reel(?:\/|$)/;

export function isSingleReelUrl(url: string): boolean {
  const parsed = parseUrl(url);
  return !!parsed && SINGLE_REEL_RE.test(parsed.pathname);
}

function routeMatches(rule: RouteRule, pathname: string): boolean {
  try {
    return new RegExp(rule.pattern).test(pathname);
  } catch {
    return false;
  }
}

/**
 * Blocks custom native-app deep links (instagram://, youtube://, intent://,
 * itms-apps://, etc.) so mobile sites cannot hijack the WebView into opening
 * the native app or app store. Standard web and WebView-internal schemes remain
 * allowed.
 */
export function isBlockedScheme(targetUrl: string): boolean {
  if (!targetUrl || targetUrl === 'about:blank') return false;
  const parsed = parseUrl(targetUrl);
  if (!parsed) return false;
  const protocol = parsed.protocol.toLowerCase();
  if (
    protocol === 'https:' ||
    protocol === 'http:' ||
    protocol === 'about:' ||
    protocol === 'data:' ||
    protocol === 'blob:'
  ) {
    return false;
  }
  return true;
}

export interface NavigationGuardState {
  currentUrl: string;
  allowedDmReelPath: string | null;
}

export function createNavigationGuardState(initialUrl: string): NavigationGuardState {
  return {
    currentUrl: initialUrl,
    allowedDmReelPath: null,
  };
}

const APP_STORE_HOSTS = new Set([
  'apps.apple.com',
  'itunes.apple.com',
  'play.google.com',
  'market.android.com',
]);

export function isAppStoreUrl(url: URL): boolean {
  return APP_STORE_HOSTS.has(url.hostname.toLowerCase());
}

/**
 * Returns true when a request should be stopped. The current URL (and any
 * currently authorized DM-opened single reel path) is needed for the one
 * exception: an individual /reel/ link opened from a DM thread.
 */
export function shouldBlockNavigation(
  platform: PlatformDefinition,
  targetUrl: string,
  currentUrl: string,
  settings: PlatformSettings,
  allowedDmReelPath: string | null = null,
): boolean {
  if (isBlockedScheme(targetUrl)) return true;

  const target = parseUrl(targetUrl, currentUrl || platform.url);
  if (!target || (target.protocol !== 'https:' && target.protocol !== 'http:')) {
    return false;
  }
  if (isAppStoreUrl(target)) return true;
  if (!isPlatformUrl(platform, target)) return false;

  const current = parseUrl(currentUrl, platform.url);
  const currentPath = current?.pathname || '/';
  const targetPath = target.pathname;
  const normalizedTargetPath = normalizePathname(targetPath);

  for (const rule of platform.routes) {
    if (!isEnabled(settings, rule.setting) || !routeMatches(rule, targetPath)) continue;
    if (rule.allowDmReel && SINGLE_REEL_RE.test(targetPath)) {
      const fromDm = /^\/direct(?:\/|$)/.test(currentPath);
      const sameAuthorizedReel =
        allowedDmReelPath !== null && normalizedTargetPath === normalizePathname(allowedDmReelPath);
      if (fromDm || sameAuthorizedReel) {
        continue;
      }
    }
    return true;
  }
  return false;
}

export interface NavigationDecision {
  blocked: boolean;
  fallbackUrl: string;
  nextState: NavigationGuardState;
}

/**
 * Evaluates a navigation event against the guard state and returns the updated
 * state. Preserves an authorized single-reel exemption across onLoadingStart /
 * onLoadingFinish for the same reel, while expiring it as soon as the user
 * navigates elsewhere or attempts to open another reel.
 */
export function evaluateNavigation(
  platform: PlatformDefinition,
  targetUrl: string,
  state: NavigationGuardState,
  settings: PlatformSettings,
  commitUrl: boolean,
): NavigationDecision {
  const blocked = shouldBlockNavigation(
    platform,
    targetUrl,
    state.currentUrl,
    settings,
    state.allowedDmReelPath,
  );

  if (blocked) {
    const fallbackUrl =
      state.currentUrl && state.currentUrl !== targetUrl ? state.currentUrl : platform.url;
    return {
      blocked: true,
      fallbackUrl,
      nextState: state,
    };
  }

  const target = parseUrl(targetUrl, state.currentUrl || platform.url);
  const current = parseUrl(state.currentUrl, platform.url);
  let nextAllowedDmReelPath = state.allowedDmReelPath;

  if (target && isPlatformUrl(platform, target)) {
    const targetPath = target.pathname;
    const normalizedTarget = normalizePathname(targetPath);
    const currentPath = current?.pathname || '/';
    if (SINGLE_REEL_RE.test(targetPath)) {
      if (/^\/direct(?:\/|$)/.test(currentPath) ||
          (state.allowedDmReelPath !== null && normalizedTarget === normalizePathname(state.allowedDmReelPath))) {
        nextAllowedDmReelPath = normalizedTarget;
      }
    } else if (commitUrl) {
      nextAllowedDmReelPath = null;
    }
  } else if (commitUrl) {
    nextAllowedDmReelPath = null;
  }

  return {
    blocked: false,
    fallbackUrl: state.currentUrl || platform.url,
    nextState: {
      currentUrl: commitUrl && targetUrl && targetUrl !== 'about:blank' ? targetUrl : state.currentUrl,
      allowedDmReelPath: nextAllowedDmReelPath,
    },
  };
}
