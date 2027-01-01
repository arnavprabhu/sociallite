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
    { key: 'hideForYou', label: 'Hide For You', info: 'Hides the For You tab and selects Following when available.', section: 'blocking' },
    { key: 'hideTrends', label: 'Hide trends', info: 'Hides Trending and Trends for you modules.', section: 'blocking' },
    { key: 'hideWhoToFollow', label: 'Hide Who to follow', info: 'Hides account recommendation modules.', section: 'blocking' },
    { key: 'blockPromoted', label: 'Block promoted posts', info: 'Hides posts explicitly marked Promoted.', section: 'blocking' },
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
      selectors: ['a[href*="/search/?q=Trending"]'],
      textPatterns: ['^Trending$', '^Trends for you$'],
      container: 'section, [role="region"], [role="listitem"], li',
    },
    {
      id: 'x-who-to-follow',
      setting: 'hideWhoToFollow',
      textPatterns: ['^Who to follow$', '^Who to follow:'],
      container: 'section, [role="region"], [role="listitem"], li',
    },
    {
      id: 'x-promoted',
      setting: 'blockPromoted',
      selectors: ['[data-testid="promoted"]', '[data-testid="placementTracking"]', 'a[href*="/advertiser/"]'],
      textPatterns: ['^Promoted$', '^Ad$'],
      container: 'article, [role="article"], li',
    },
  ],
  routes: [],
};
