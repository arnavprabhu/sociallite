import type { PlatformDefinition } from '../types';

export const snapchat: PlatformDefinition = {
  id: 'snapchat',
  name: 'Snapchat',
  url: 'https://www.snapchat.com/',
  origin: 'https://www.snapchat.com',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  accent: '#FFFC00',
  defaultSettings: {
    hideSpotlight: true,
    hideDiscover: true,
  },
  settings: [
    { key: 'hideSpotlight', label: 'Hide Spotlight', info: 'Hides Spotlight navigation and blocks Spotlight routes.', section: 'blocking' },
    { key: 'hideDiscover', label: 'Hide Discover', info: 'Hides Discover navigation and blocks Discover routes.', section: 'blocking' },
  ],
  rules: [
    {
      id: 'snapchat-spotlight',
      setting: 'hideSpotlight',
      selectors: ['a[href*="/spotlight"]', '[aria-label*="Spotlight" i]'],
      textPatterns: ['^Spotlight$'],
      container: 'nav li, [role="navigation"] li, [role="tab"], [role="tablist"] [role="tab"]',
    },
    {
      id: 'snapchat-discover',
      setting: 'hideDiscover',
      selectors: ['a[href*="/discover"]', '[aria-label*="Discover" i]'],
      textPatterns: ['^Discover$'],
      container: 'nav li, [role="navigation"] li, [role="tab"], [role="tablist"] [role="tab"]',
    },
  ],
  routes: [
    { pattern: '^/spotlight(?:/|$)', setting: 'hideSpotlight' },
    { pattern: '^/discover(?:/|$)', setting: 'hideDiscover' },
  ],
};
