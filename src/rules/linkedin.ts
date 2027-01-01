import type { PlatformDefinition } from '../types';

export const linkedin: PlatformDefinition = {
  id: 'linkedin',
  name: 'LinkedIn',
  url: 'https://www.linkedin.com/feed/',
  origin: 'https://www.linkedin.com',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  accent: '#0A66C2',
  defaultSettings: {
    blockPromoted: true,
    blockSuggestedPosts: true,
    hidePeopleYouMayKnow: true,
  },
  settings: [
    { key: 'blockPromoted', label: 'Block promoted posts', info: 'Hides posts explicitly marked Promoted or Sponsored.', section: 'blocking' },
    { key: 'blockSuggestedPosts', label: 'Block suggested posts', info: 'Hides suggested and recommended posts in your feed.', section: 'blocking' },
    { key: 'hidePeopleYouMayKnow', label: 'Hide People you may know', info: 'Hides People you may know and suggestion modules on Feed and My Network.', section: 'blocking' },
  ],
  rules: [
    {
      id: 'linkedin-promoted',
      setting: 'blockPromoted',
      selectors: ['[data-test-id="promoted"]', 'a[href*="/ads/"]'],
      textPatterns: ['^Promoted$', '^Sponsored$'],
      container: '[role="listitem"], article, [role="article"], li, div[data-test-id]',
    },
    {
      id: 'linkedin-suggested',
      setting: 'blockSuggestedPosts',
      textPatterns: [
        '^Suggested for you$',
        '^Suggested$',
        '^Recommended for you$',
        '^Because you follow',
        '^Add to your feed$',
      ],
      container: '[role="listitem"], article, [role="article"], li, section',
    },
    {
      id: 'linkedin-people',
      setting: 'hidePeopleYouMayKnow',
      textPatterns: [
        '^People you may know\\b',
        '^More suggestions for you$',
        '^Pages you may like\\b',
        '^Newsletters you may like\\b',
      ],
      container: 'section, [role="region"], [role="listitem"], li',
    },
  ],
  routes: [],
};
