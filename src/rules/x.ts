import type { PlatformDefinition } from '../types';

export const x: PlatformDefinition = {
  id: 'x',
  name: 'X',
  url: 'https://x.com/home',
  origin: 'https://x.com',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  accent: '#000000',
  defaultSettings: {
    hideForYou: true,
    hideTrends: true,
    hideWhoToFollow: true,
    blockPromoted: true,
  },
  settings: [
    { key: 'hideForYou', label: 'Hide For You', info: 'Hides the For You tab and switches your home feed to Following.', section: 'blocking' },
    { key: 'hideTrends', label: 'Hide trends', info: 'Hides Trending, Today’s news, and Explore trend modules while keeping Search.', section: 'blocking' },
    { key: 'hideWhoToFollow', label: 'Hide Who to follow', info: 'Hides Who to follow account recommendation modules.', section: 'blocking' },
    { key: 'blockPromoted', label: 'Block promoted posts', info: 'Hides posts marked Ad or Promoted.', section: 'blocking' },
  ],
  rules: [
    {
      id: 'x-for-you-tab',
      setting: 'hideForYou',
      textPatterns: ['^For you$', '^For You$'],
      container: 'nav [role="tab"], [role="tablist"] [role="tab"], nav li, [role="navigation"] li',
    },
    {
      id: 'x-following-default',
      setting: 'hideForYou',
      scope: 'home',
      mode: 'default-tab',
      tabText: 'Following',
    },
    {
      id: 'x-trends',
      setting: 'hideTrends',
      selectors: ['a[href*="/search/?q=Trending"]', '[data-testid="trend"]'],
      textPatterns: [
        '^Trending$',
        '^Trends for you$',
        '^What’s happening$',
        "^What's happening$",
        "^Today's news$",
        '^Today’s news$',
        '·\\s*Trending$',
        '^Trending in\\b',
        '^Trending with\\b',
      ],
      container: 'li, [role="listitem"], [data-testid="trend"], section, [role="region"]',
    },
    {
      id: 'x-trends-tab',
      setting: 'hideTrends',
      textPatterns: ['^Trending$'],
      container: '[role="tablist"] [role="tab"], [role="tab"]',
    },
    {
      id: 'x-who-to-follow',
      setting: 'hideWhoToFollow',
      textPatterns: ['^Who to follow$', '^Who to follow:'],
      container: 'li, [role="listitem"], section, [role="region"]',
    },
    {
      id: 'x-promoted',
      setting: 'blockPromoted',
      selectors: ['[data-testid="promoted"]', '[data-testid="placementTracking"]', 'a[href*="/advertiser/"]'],
      textPatterns: ['^Promoted$', '^Ad$'],
      container: 'li, [role="article"], article',
    },
  ],
  routes: [],
};
