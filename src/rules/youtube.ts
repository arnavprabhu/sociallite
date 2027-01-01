import type { PlatformDefinition } from '../types';

export const youtube: PlatformDefinition = {
  id: 'youtube',
  name: 'YouTube',
  url: 'https://m.youtube.com/',
  origin: 'https://m.youtube.com',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  accent: '#FF0000',
  defaultSettings: {
    blockShorts: true,
    hideHomeRecommendations: true,
    blockAutoplay: true,
    hideEndScreenSuggestions: true,
    blockAds: true,
  },
  settings: [
    { key: 'blockShorts', label: 'Block Shorts', info: 'Hides Shorts shelves and navigation and blocks /shorts/ routes.', section: 'blocking' },
    { key: 'hideHomeRecommendations', label: 'Hide home recommendations', info: 'Hides the recommendation feed while keeping Subscriptions and search.', section: 'blocking' },
    { key: 'blockAutoplay', label: 'Block autoplay-next', info: 'Removes autoplay attributes and suppresses the site’s ended-to-next handler.', section: 'blocking' },
    { key: 'hideEndScreenSuggestions', label: 'Hide end-screen suggestions', info: 'Hides Up next and end-screen recommendation cards.', section: 'blocking' },
    { key: 'blockAds', label: 'Block ads', info: 'Hides YouTube ad slots and promoted video renderers.', section: 'blocking' },
  ],
  rules: [
    {
      id: 'youtube-shorts-shelves',
      setting: 'blockShorts',
      selectors: ['ytm-reel-shelf-renderer', 'reel-shelf-renderer', 'ytd-reel-shelf-renderer'],
    },
    {
      id: 'youtube-shorts-sections',
      setting: 'blockShorts',
      selectors: ['ytm-rich-section-renderer', 'ytd-rich-section-renderer'],
      has: 'a[href*="/shorts/"]',
    },
    {
      id: 'youtube-shorts-navigation',
      setting: 'blockShorts',
      selectors: ['a[href*="/shorts"]', '[aria-label*="Shorts" i]'],
      container: 'ytm-pivot-bar-item-renderer, nav li, ytd-horizontal-list-renderer li, [role="navigation"] li, [role="tab"]',
    },
    {
      id: 'youtube-home-recommendations',
      setting: 'hideHomeRecommendations',
      selectors: [
        'ytm-rich-item-renderer',
        'ytm-video-with-context-renderer',
        'ytm-compact-video-renderer',
        'ytd-rich-item-renderer',
        'ytd-video-renderer',
        'ytd-grid-video-renderer',
      ],
      scope: 'home',
    },
    {
      id: 'youtube-autoplay',
      setting: 'blockAutoplay',
      selectors: ['video'],
      mode: 'autoplay',
    },
    {
      id: 'youtube-end-screen',
      setting: 'hideEndScreenSuggestions',
      selectors: [
        'ytm-autonav-bar',
        '.ytp-ce-element',
        '.ytp-endscreen-content',
        'ytd-end-screen',
        'ytd-watch-next-end-screen-renderer',
        '[aria-label*="Up next" i]',
      ],
      textPatterns: ['^Up next$', '^Watch next$'],
      container: 'ytm-autonav-bar, ytd-end-screen, ytd-watch-next-end-screen-renderer, section',
    },
    {
      id: 'youtube-ads',
      setting: 'blockAds',
      selectors: [
        'ytm-ad-slot-renderer',
        'ytm-promoted-sparkles-web-renderer',
        'ytm-promoted-video-renderer',
        'ytd-ad-slot-renderer',
        'ytd-promoted-video-renderer',
      ],
      textPatterns: ['^Sponsored$', '^Ad$'],
      container: 'ytm-ad-slot-renderer, ytm-promoted-sparkles-web-renderer, ytd-ad-slot-renderer, ytd-promoted-video-renderer, article',
    },
  ],
  routes: [
    { pattern: '^/shorts(?:/|$)', setting: 'blockShorts' },
    { pattern: '^/feed/trending(?:/|$)', setting: 'hideHomeRecommendations' },
  ],
};
