import type { PlatformDefinition } from '../types';

export const facebook: PlatformDefinition = {
  id: 'facebook',
  name: 'Facebook',
  url: 'https://m.facebook.com/',
  origin: 'https://m.facebook.com',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  accent: '#1877F2',
  defaultSettings: {
    hideReelsWatch: true,
    blockSuggestedPosts: true,
    hideMarketplaceNudges: true,
    blockSponsoredPosts: true,
  },
  settings: [
    { key: 'hideReelsWatch', label: 'Hide Reels/Watch', info: 'Hides Reels and Watch navigation and blocks their routes.', section: 'blocking' },
    { key: 'blockSuggestedPosts', label: 'Block suggested posts', info: 'Hides suggested and recommended posts.', section: 'blocking' },
    { key: 'hideMarketplaceNudges', label: 'Hide Marketplace nudges', info: 'Hides Marketplace navigation and recommendation modules.', section: 'blocking' },
    { key: 'blockSponsoredPosts', label: 'Block sponsored posts', info: 'Hides posts marked Sponsored.', section: 'blocking' },
  ],
  rules: [
    {
      id: 'facebook-reels-watch',
      setting: 'hideReelsWatch',
      selectors: ['a[href*="/reels/"]', 'a[href*="/watch/"]', '[aria-label*="Reels" i]', '[aria-label*="Watch" i]'],
      textPatterns: ['^Reels$', '^Watch$'],
      container: 'nav li, [role="navigation"] li, [role="tab"], [role="tablist"] [role="tab"]',
    },
    {
      id: 'facebook-reels-feed',
      setting: 'hideReelsWatch',
      selectors: ['article', '[role="article"]', 'section'],
      has: 'a[href*="/reels/"], a[href*="/watch/"]',
      scope: 'home',
    },
    {
      id: 'facebook-suggested',
      setting: 'blockSuggestedPosts',
      textPatterns: ['^Suggested for you$', '^Suggested$', '^Recommended for you$', '^Because you follow'],
      container: 'article, [role="article"], li, section',
    },
    {
      id: 'facebook-marketplace',
      setting: 'hideMarketplaceNudges',
      selectors: ['a[href*="/marketplace/"]'],
      textPatterns: ['^Marketplace$', '^Marketplace for you$'],
      container: 'nav li, [role="navigation"] li, section, [role="region"], li',
    },
    {
      id: 'facebook-sponsored',
      setting: 'blockSponsoredPosts',
      textPatterns: ['^Sponsored$', '^Sponsored ·'],
      container: 'article, [role="article"], li',
    },
  ],
  routes: [
    { pattern: '^/reels(?:/|$)', setting: 'hideReelsWatch' },
    { pattern: '^/watch(?:/|$)', setting: 'hideReelsWatch' },
  ],
};
