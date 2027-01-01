import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createNavigationGuardState,
  evaluateNavigation,
  isBlockedScheme,
  shouldBlockNavigation,
} from '../src/navigation';
import { getPlatform } from '../src/platforms';
import { createDefaultAppSettings } from '../src/settings';
import type { PlatformId } from '../src/types';

const cases: Array<{
  platform: PlatformId;
  path: string;
  expected: boolean;
}> = [
  { platform: 'instagram', path: '/reels/123/', expected: true },
  { platform: 'instagram', path: '/explore/', expected: true },
  { platform: 'instagram', path: '/explore/tags/travel/', expected: true },
  { platform: 'instagram', path: '/explore/search/', expected: false },
  { platform: 'instagram', path: '/saved/', expected: true },
  { platform: 'instagram', path: '/friend/saved/', expected: true },
  { platform: 'instagram', path: '/stories/123/', expected: true },
  { platform: 'youtube', path: '/shorts/123', expected: true },
  { platform: 'youtube', path: '/feed/trending', expected: true },
  { platform: 'tiktok', path: '/for-you', expected: true },
  { platform: 'facebook', path: '/reels/', expected: true },
  { platform: 'facebook', path: '/watch/', expected: true },
  { platform: 'snapchat', path: '/spotlight/', expected: true },
  { platform: 'snapchat', path: '/discover/', expected: true },
  { platform: 'reddit', path: '/popular/', expected: true },
  { platform: 'reddit', path: '/all/', expected: true },
  { platform: 'reddit', path: '/r/popular/', expected: true },
  { platform: 'reddit', path: '/r/all/', expected: true },
  { platform: 'reddit', path: '/r/alligators/', expected: false },
];

test('configured platform routes are blocked with their default settings', () => {
  for (const item of cases) {
    const platform = getPlatform(item.platform);
    const settings = createDefaultAppSettings().platforms[item.platform];
    if (item.platform === 'instagram' && (item.path.includes('/saved/') || item.path === '/stories/123/')) {
      settings.hideSavedPosts = true;
      settings.hideStories = true;
    }
    const target = new URL(item.path, platform.url).href;
    assert.equal(
      shouldBlockNavigation(platform, target, platform.url, settings),
      item.expected,
      `${item.platform}: ${item.path}`,
    );
  }
});

test('turning off a route setting re-enables navigation', () => {
  const platform = getPlatform('facebook');
  const settings = createDefaultAppSettings().platforms.facebook;
  settings.hideReelsWatch = false;
  assert.equal(shouldBlockNavigation(platform, 'https://m.facebook.com/reels/', platform.url, settings), false);
});

test('DM reel exception survives onShouldStartLoad, onLoadingStart, and onLoadingFinish without self-blocking', () => {
  const platform = getPlatform('instagram');
  const settings = createDefaultAppSettings().platforms.instagram;
  let state = createNavigationGuardState('https://www.instagram.com/direct/t/123/');

  // 1. onShouldStartLoadWithRequest (commitUrl = false)
  let decision = evaluateNavigation(platform, 'https://www.instagram.com/reel/abc123/', state, settings, false);
  assert.equal(decision.blocked, false);
  state = decision.nextState;
  assert.equal(state.allowedDmReelPath, '/reel/abc123');

  // 2. onNavigationStateChange (onLoadingStart, commitUrl = true)
  decision = evaluateNavigation(platform, 'https://www.instagram.com/reel/abc123/', state, settings, true);
  assert.equal(decision.blocked, false);
  state = decision.nextState;

  // 3. onNavigationStateChange (onLoadingFinish, commitUrl = true) with query redirect
  decision = evaluateNavigation(platform, 'https://www.instagram.com/reel/abc123/?igsh=xyz', state, settings, true);
  assert.equal(decision.blocked, false);
  state = decision.nextState;

  // 4. Attempting to swipe/navigate to a DIFFERENT reel is blocked
  decision = evaluateNavigation(platform, 'https://www.instagram.com/reel/other999/', state, settings, false);
  assert.equal(decision.blocked, true);

  // 5. Plural /reels/ is always blocked
  decision = evaluateNavigation(platform, 'https://www.instagram.com/reels/abc123/', state, settings, false);
  assert.equal(decision.blocked, true);

  // 6. Navigating back to home clears the exemption
  decision = evaluateNavigation(platform, 'https://www.instagram.com/', state, settings, true);
  assert.equal(decision.blocked, false);
  state = decision.nextState;
  assert.equal(state.allowedDmReelPath, null);

  // 7. Re-opening the same reel from home is now blocked
  decision = evaluateNavigation(platform, 'https://www.instagram.com/reel/abc123/', state, settings, false);
  assert.equal(decision.blocked, true);

  // 8. Username-prefixed /{username}/reel/{id}/ is blocked from home but allowed from DM
  assert.equal(
    shouldBlockNavigation(platform, 'https://www.instagram.com/zlatan/reel/DhqaxoeAS4x/', 'https://www.instagram.com/', settings),
    true,
  );
  assert.equal(
    shouldBlockNavigation(platform, 'https://www.instagram.com/zlatan/reel/DhqaxoeAS4x/', 'https://www.instagram.com/direct/t/123/', settings),
    false,
  );
});

test('custom native-app schemes are blocked while web schemes remain allowed', () => {
  const platform = getPlatform('instagram');
  const settings = createDefaultAppSettings().platforms.instagram;
  for (const blocked of [
    'instagram://reels',
    'tiktok://feed',
    'intent://open',
    'itms-apps://apps.apple.com/app/123',
    'https://apps.apple.com/us/app/instagram/id389801252',
    'https://play.google.com/store/apps/details?id=com.instagram.android',
  ]) {
    assert.equal(shouldBlockNavigation(platform, blocked, platform.url, settings), true, blocked);
  }
  assert.equal(isBlockedScheme('instagram://reels'), true);
  for (const allowed of ['about:blank', 'https://www.instagram.com/', 'https://accounts.google.com/']) {
    assert.equal(isBlockedScheme(allowed), false, allowed);
  }
});

test('web.snapchat.com routes are matched under snapchat rules', () => {
  const platform = getPlatform('snapchat');
  const settings = createDefaultAppSettings().platforms.snapchat;
  assert.equal(
    shouldBlockNavigation(platform, 'https://web.snapchat.com/spotlight/', 'https://web.snapchat.com/', settings),
    true,
  );
  assert.equal(
    shouldBlockNavigation(platform, 'https://web.snapchat.com/chat/', 'https://web.snapchat.com/', settings),
    false,
  );
});
