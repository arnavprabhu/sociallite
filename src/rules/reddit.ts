import type { PlatformDefinition } from '../types';

export const reddit: PlatformDefinition = {
  id: 'reddit',
  name: 'Reddit',
  url: 'https://www.reddit.com/',
  origin: 'https://www.reddit.com',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  accent: '#FF4500',
  defaultSettings: {
    hidePopularAll: true,
    hideRecommendedPosts: true,
    subscriptionsOnly: true,
    blockPromoted: true,
  },
  settings: [
    { key: 'hidePopularAll', label: 'Hide Popular/All', info: 'Hides Popular and All navigation and blocks /popular, /all, /r/popular, and /r/all routes.', section: 'blocking' },
    { key: 'hideRecommendedPosts', label: 'Hide recommended posts', info: 'Hides posts and modules labelled Recommended.', section: 'blocking' },
    { key: 'subscriptionsOnly', label: 'Subscriptions only', info: 'Hides non-subscribed community suggestions and Join-prompted posts on the home feed.', section: 'blocking' },
    { key: 'blockPromoted', label: 'Block promoted posts', info: 'Hides posts explicitly marked Promoted.', section: 'blocking' },
  ],
  rules: [
    {
      id: 'reddit-popular-all',
      setting: 'hidePopularAll',
      selectors: [
        'a[href="/popular"]',
        'a[href="/popular/"]',
        'a[href="/r/popular"]',
        'a[href="/r/popular/"]',
        'a[href="/all"]',
        'a[href="/all/"]',
        'a[href="/r/all"]',
        'a[href="/r/all/"]',
        '[aria-label="Popular" i]',
        '[aria-label="All" i]',
      ],
      textPatterns: ['^Popular$', '^All$'],
      container: 'nav li, [role="navigation"] li, [role="tab"], [role="tablist"] [role="tab"]',
    },
    {
      id: 'reddit-recommended',
      setting: 'hideRecommendedPosts',
      textPatterns: ['^Recommended$', '^Recommended for you$', '^Recommended posts$'],
      container: 'shreddit-post, article, [role="article"], li, section',
    },
    {
      id: 'reddit-subscriptions-only',
      setting: 'subscriptionsOnly',
      selectors: ['shreddit-post[recommendation-source]', 'shreddit-post[is-suggested]'],
      textPatterns: ['^Because you visited', '^Similar to r/', '^Popular near you$', '^Join$'],
      container: 'shreddit-post, article, [role="article"], li',
      scope: 'home',
    },
    {
      id: 'reddit-promoted',
      setting: 'blockPromoted',
      selectors: ['shreddit-ad-post', '[data-testid="promoted"]', 'a[href*="/ads/"]'],
      textPatterns: ['^Promoted$', '^Sponsored$'],
      container: 'shreddit-ad-post, shreddit-post, article, [role="article"], li',
    },
  ],
  routes: [
    { pattern: '^/(?:r/)?popular(?:/|$)', setting: 'hidePopularAll' },
    { pattern: '^/(?:r/)?all(?:/|$)', setting: 'hidePopularAll' },
  ],
};
