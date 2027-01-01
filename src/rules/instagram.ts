import type { PlatformDefinition } from '../types';

const postContainer = 'article, li, [role="listitem"]';
const navigationContainer = 'nav li, footer li, [role="navigation"] li, [role="tablist"] li, nav > div, footer > div';

/**
 * Instagram rules deliberately prefer links, roles and visible text over
 * generated class names. The observer in injection.ts re-runs these rules
 * after React re-renders the page.
 */
export const instagram: PlatformDefinition = {
  id: 'instagram',
  name: 'Instagram',
  url: 'https://www.instagram.com/',
  origin: 'https://www.instagram.com',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  accent: '#E1306C',
  defaultSettings: {
    blockReels: true,
    blockPostSearch: true,
    hideReposts: false,
    hideAiPosts: false,
    favorites: false,
    instagramFavorites: [],
    hideSingleVideoPosts: false,
    blockAds: true,
    blockSuggestedPosts: true,
    blockStoryAds: true,
    hideComments: false,
    hideStories: false,
    hideSavedPosts: false,
    hideFeed: false,
  },
  settings: [
    { key: 'blockReels', label: 'Block Reels', info: 'Removes Reels navigation, feed reels, and /reels/ routes.', section: 'blocking' },
    { key: 'blockPostSearch', label: 'Block Post Search', info: 'Blocks Explore grid and hides post results while keeping account search available.', section: 'blocking' },
    { key: 'hideReposts', label: 'Hide reposts', info: 'Hides posts whose visible marker says they were reposted.', badge: 'Beta', section: 'settings' },
    { key: 'hideAiPosts', label: 'Hide AI-labelled posts', info: 'Hides posts explicitly labelled AI or AI-generated.', badge: 'Beta', section: 'settings' },
    { key: 'favorites', label: 'Favorites', info: 'Shows only followed accounts whose usernames are in your Favorites list.', badge: 'New', section: 'settings' },
    { key: 'hideSingleVideoPosts', label: 'Hide single-video posts', info: 'Hides home-feed posts that contain a single video without hiding carousels.', section: 'settings' },
    { key: 'blockAds', label: 'Block Ads', info: 'Hides posts marked Sponsored or paid partnership.', section: 'settings' },
    { key: 'blockSuggestedPosts', label: 'Block Suggested Posts', info: 'Hides suggested posts and stops the home feed at the caught-up marker.', section: 'settings' },
    { key: 'blockStoryAds', label: 'Block story ads', info: 'Hides story items explicitly marked as sponsored.', section: 'settings' },
    { key: 'hideComments', label: 'Hide comments', info: 'Hides comment lists and comment regions on posts without hiding carousels.', section: 'settings' },
    { key: 'hideStories', label: 'Hide stories', info: 'Hides the home stories tray and blocks story routes.', section: 'settings' },
    { key: 'hideSavedPosts', label: 'Hide saved posts', info: 'Hides the Saved navigation item and blocks Saved routes.', section: 'settings' },
    { key: 'hideFeed', label: 'Hide feed', info: 'Hides the home feed while leaving DMs, profiles, and posting available.', section: 'settings' },
  ],
  rules: [
    {
      id: 'instagram-reels-navigation',
      setting: 'blockReels',
      selectors: ['a[href*="/reels/"]', 'a[href="/reels"]', '[aria-label*="Reels" i]'],
      container: navigationContainer,
    },
    {
      id: 'instagram-reels-feed',
      setting: 'blockReels',
      selectors: ['article'],
      has: 'a[href*="/reels/"], a[href*="/reel/"], [aria-label*="Reel" i]',
      scope: 'home',
    },
    {
      id: 'instagram-explore-navigation',
      setting: 'blockPostSearch',
      selectors: ['a[href="/explore"]', 'a[href="/explore/"]', '[aria-label="Explore" i]'],
      container: navigationContainer,
    },
    {
      id: 'instagram-explore-post-results',
      setting: 'blockPostSearch',
      selectors: ['a[href*="/p/"]', 'a[href*="/reel/"]', 'a[href*="/reels/"]'],
      container: postContainer,
      scope: 'explore',
    },
    {
      id: 'instagram-reposts',
      setting: 'hideReposts',
      textPatterns: ['^Reposted$', '^Reposted by', 'reposted by'],
      container: postContainer,
    },
    {
      id: 'instagram-ai-posts',
      setting: 'hideAiPosts',
      textPatterns: ['^AI$', '^AI-generated$', '^AI generated$', '^Artificial intelligence$'],
      container: postContainer,
    },
    {
      id: 'instagram-favorites-feed',
      setting: 'favorites',
      selectors: ['article'],
      accountSelector: 'a[href]',
      listKey: 'instagramFavorites',
      scope: 'home',
      mode: 'favorites-only',
    },
    {
      id: 'instagram-single-video-posts',
      setting: 'hideSingleVideoPosts',
      selectors: ['article'],
      has: 'video',
      notHas: 'button[aria-label="Next"], [aria-label*="Carousel" i], a[href*="/reels/"], a[href*="/reel/"]',
      scope: 'home',
    },
    {
      id: 'instagram-ads',
      setting: 'blockAds',
      selectors: ['[data-ad-preview="true"]', '[aria-label="Sponsored"]'],
      textPatterns: ['^Sponsored$', '^Sponsored ·', '^Paid partnership$'],
      container: postContainer,
    },
    {
      id: 'instagram-suggested-posts',
      setting: 'blockSuggestedPosts',
      textPatterns: ['^Suggested for you$', '^Suggested$', '^Because you follow', '^Recommended for you$', '^People you may know$'],
      container: 'article, li, [role="listitem"], section',
    },
    {
      id: 'instagram-story-ads',
      setting: 'blockStoryAds',
      selectors: ['a[href*="/stories/"][data-ad="true"]', '[aria-label*="Sponsored story" i]'],
      textPatterns: ['^Sponsored story$', '^Story ad$'],
      container: 'li, [role="listitem"], article',
    },
    {
      id: 'instagram-comments',
      setting: 'hideComments',
      selectors: [
        '[aria-label="Comments"]',
        '[aria-label*="comment" i][role="list"]',
        '[data-comment-id]',
        'ul[class*="comment" i]',
        'a[href*="/comments/"]',
      ],
    },
    {
      id: 'instagram-stories',
      setting: 'hideStories',
      selectors: ['a[href*="/stories/"]', '[aria-label*="Stories" i]'],
      container: 'li, [role="listitem"], nav > div, footer > div',
      scope: 'home',
    },
    {
      id: 'instagram-saved',
      setting: 'hideSavedPosts',
      selectors: ['a[href*="/saved/"]', 'a[href="/saved"]', '[aria-label*="Saved" i]'],
      container: navigationContainer,
    },
    {
      id: 'instagram-hide-feed',
      setting: 'hideFeed',
      selectors: ['article', 'main [role="list"]', 'main ul', 'main > div'],
      scope: 'home',
      mode: 'hide-feed',
    },
    {
      id: 'instagram-feed-end',
      setting: 'blockSuggestedPosts',
      scope: 'home',
      mode: 'end-feed',
      endMarkers: [
        "^You're all caught up$",
        "^You’re all caught up$",
        "^You've seen all new posts from the past 3 days$",
        "^You’ve seen all new posts from the past 3 days$",
      ],
    },
  ],
  routes: [
    { pattern: '^/reels(?:/|$)', setting: 'blockReels' },
    // Instagram uses /reel/ for an individual post shared in a DM.
    { pattern: '^/reel(?:/|$)', setting: 'blockReels', allowDmReel: true },
    // Block Explore post grid while allowing /explore/search/ for account search.
    { pattern: '^/explore(?!/search(?:/|$))(?:/|$)', setting: 'blockPostSearch' },
    // Covers both /saved/ and /{username}/saved/.
    { pattern: '^(?:/[^/]+)?/saved(?:/|$)', setting: 'hideSavedPosts' },
    { pattern: '^/stories(?:/|$)', setting: 'hideStories' },
  ],
};
