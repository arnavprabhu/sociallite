import type { PlatformDefinition } from '../types';

export const tiktok: PlatformDefinition = {
  id: 'tiktok',
  name: 'TikTok',
  url: 'https://www.tiktok.com/',
  origin: 'https://www.tiktok.com',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  accent: '#25F4EE',
  defaultSettings: {
    hideForYou: true,
    blockEndlessScroll: true,
  },
  settings: [
    { key: 'hideForYou', label: 'Hide For You', info: 'Hides For You and selects Following when the mobile site provides it.', section: 'blocking' },
    { key: 'blockEndlessScroll', label: 'Block endless scroll', info: 'Suppresses loading-sentinel observers and hides subsequent loading placeholders.', section: 'blocking' },
  ],
  rules: [
    {
      id: 'tiktok-for-you',
      setting: 'hideForYou',
      selectors: ['a[href*="/for-you"]', 'a[href*="/for-you/"]'],
      textPatterns: ['^For You$', '^For you$'],
      container: 'nav li, [role="navigation"] li, [role="tab"], [role="tablist"] [role="tab"]',
    },
    {
      id: 'tiktok-following-default',
      setting: 'hideForYou',
      scope: 'home',
      mode: 'default-tab',
      tabText: 'Following',
    },
    {
      id: 'tiktok-endless-scroll',
      setting: 'blockEndlessScroll',
      mode: 'infinite-scroll',
    },
  ],
  routes: [
    { pattern: '^/for-you(?:/|$)', setting: 'hideForYou' },
  ],
};
