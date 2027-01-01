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

