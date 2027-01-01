import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { getPlatform } from '../src/platforms';
import { createDefaultAppSettings } from '../src/settings';
import { createInjectionSource } from '../src/webview/injection';
import type { PlatformDefinition, PlatformSettings } from '../src/types';

function defaults(platform: PlatformDefinition): PlatformSettings {
  return createDefaultAppSettings().platforms[platform.id];
}

function displayOf(element: Element | null | undefined): string | undefined {
  return (element as HTMLElement | null | undefined)?.style.display;
}

function runFixture(
  platform: PlatformDefinition,
  html: string,
  settings: PlatformSettings,
  url?: string,
) {
  const dom = new JSDOM(html, {
    url: url || platform.url,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  (dom.window as any).ReactNativeWebView = { postMessage: () => undefined };
  dom.window.eval(createInjectionSource(platform, settings, false));
  (dom.window as any).__socialLiteApply();
  return dom;
}

test('Instagram Block Reels hides feed reels without hiding regular friend video posts and rebalances nav', () => {
  const platform = getPlatform('instagram');
  const dom = runFixture(platform, `
    <html><body>
      <nav>
        <ul id="tab-list">
          <li id="home-tab"><a href="/">Home</a></li>
          <li id="reels-tab"><a href="/reels/">Reels</a></li>
          <li id="dm-tab"><a href="/direct/inbox/">Messages</a></li>
        </ul>
      </nav>
      <main>
        <article id="feed-reel-singular"><a href="/reel/123/">Reel</a><video></video></article>
        <article id="feed-reel-plural"><a href="/reels/456/">Reels</a></article>
        <article id="friend-video"><a href="/friend/">Friend</a><video></video></article>
      </main>
    </body></html>
  `, defaults(platform));
  const document = dom.window.document;
  assert.equal(displayOf(document.getElementById('reels-tab')), 'none');
  assert.equal(document.getElementById('tab-list')?.getAttribute('data-sociallite-rebalance'), 'true');
  assert.equal(displayOf(document.getElementById('feed-reel-singular')), 'none');
  assert.equal(displayOf(document.getElementById('feed-reel-plural')), 'none');
  assert.notEqual(displayOf(document.getElementById('friend-video')), 'none');

  // Turning off blockReels restores the tab and clears rebalancing
  (dom.window as any).__socialLiteUpdate({ ...defaults(platform), blockReels: false }, false);
  assert.notEqual(displayOf(document.getElementById('reels-tab')), 'none');
  assert.equal(document.getElementById('tab-list')?.hasAttribute('data-sociallite-rebalance'), false);
  dom.window.close();
});

test('Instagram hideSingleVideoPosts works independently and preserves video carousels', () => {
  const platform = getPlatform('instagram');
  const settings: PlatformSettings = {
    ...defaults(platform),
    blockReels: false,
    hideSingleVideoPosts: true,
  };
  const dom = runFixture(platform, `
    <html><body><main>
      <article id="single-video"><a href="/friend/">Friend</a><video></video></article>
      <article id="video-carousel"><a href="/friend/">Friend</a><video></video><button aria-label="Next">Next</button></article>
      <article id="photo-post"><a href="/friend/">Friend</a><img alt="Photo" /></article>
    </main></body></html>
  `, settings);
  const document = dom.window.document;
  assert.equal(displayOf(document.getElementById('single-video')), 'none');
  assert.notEqual(displayOf(document.getElementById('video-carousel')), 'none');
  assert.notEqual(displayOf(document.getElementById('photo-post')), 'none');
  dom.window.close();
});

test('Instagram optional post, comment, story, saved, and hideFeed rules work without breaking carousels', () => {
  const platform = getPlatform('instagram');
  const settings: PlatformSettings = {
    ...defaults(platform),
    hideReposts: true,
    hideAiPosts: true,
    blockStoryAds: true,
    hideComments: true,
    hideStories: true,
    hideSavedPosts: true,
    blockSuggestedPosts: true,
  };
  const dom = runFixture(platform, `
    <html><body>
      <nav>
        <a id="stories" href="/stories/123/">Stories</a>
        <a id="saved" href="/friend/saved/">Saved</a>
        <a id="messages" href="/direct/inbox/">Messages</a>
      </nav>
      <main>
        <article id="repost"><span>Reposted by friend</span></article>
        <article id="ai"><span>AI content</span></article>
        <article id="ad-label"><span>Ad</span><a href="https://www.facebook.com/ads/ig_redirect/?d=1">Shop now</a></article>
        <article id="story-ad"><span>Sponsored story</span></article>
        <article id="suggested"><span>Suggested for you</span></article>
        <article id="carousel-post">
          <ul id="carousel-slides"><li>Slide 1</li><li>Slide 2</li></ul>
          <div id="comments" aria-label="Comments"><span>Nice!</span></div>
        </article>
      </main>
    </body></html>
  `, settings);
  const document = dom.window.document;
  for (const id of ['stories', 'saved', 'repost', 'ai', 'ad-label', 'story-ad', 'suggested', 'comments']) {
    assert.equal(displayOf(document.getElementById(id)), 'none', id);
  }
  assert.notEqual(displayOf(document.getElementById('carousel-slides')), 'none');
  assert.notEqual(displayOf(document.getElementById('carousel-post')), 'none');
  assert.notEqual(displayOf(document.getElementById('messages')), 'none');

  // Enable hideFeed on home: hides feed posts while keeping nav intact
  (dom.window as any).__socialLiteUpdate({ ...settings, hideFeed: true }, false);
  assert.equal(displayOf(document.getElementById('carousel-post')), 'none');
  assert.notEqual(displayOf(document.getElementById('messages')), 'none');
  dom.window.close();
});

test('Instagram Explore search removes post cards while retaining account results', () => {
  const platform = getPlatform('instagram');
  const dom = runFixture(platform, `
    <html><body><main>
      <article id="post-result"><a href="/p/123/">Post</a></article>
      <article id="account-result"><a href="/friend/">Friend</a></article>
    </main></body></html>
  `, defaults(platform), 'https://www.instagram.com/explore/search/');
  assert.equal(displayOf(dom.window.document.getElementById('post-result')), 'none');
  assert.notEqual(displayOf(dom.window.document.getElementById('account-result')), 'none');
  dom.window.close();
});

test('Instagram end-feed hides posts inside nested React wrappers and preserves above-marker IntersectionObserver', () => {
  const platform = getPlatform('instagram');
  const dom = new JSDOM(`
    <html><body><main>
      <div class="react-shell">
        <div class="feed-list">
          <article id="friend-post"><a href="/friend/">Friend</a><span>Hello</span></article>
          <div id="caught-up-wrap"><span>You’re all caught up</span></div>
          <article id="nested-after-1"><a href="/other/">Suggested 1</a></article>
          <article id="nested-after-2"><a href="/other2/">Suggested 2</a></article>
        </div>
        <div id="later-section"><span>More content</span></div>
      </div>
    </main></body></html>
  `, {
    url: platform.url,
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });

  const observers: Array<{ cb: (entries: any[], obs: any) => void }> = [];
  (dom.window as any).IntersectionObserver = class FakeIntersectionObserver {
    cb: (entries: any[], obs: any) => void;
    constructor(cb: (entries: any[], obs: any) => void) {
      this.cb = cb;
      observers.push({ cb });
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  (dom.window as any).ReactNativeWebView = { postMessage: () => undefined };

  dom.window.eval(createInjectionSource(platform, defaults(platform), false));
  (dom.window as any).__socialLiteApply();

  const document = dom.window.document;
  assert.notEqual(displayOf(document.getElementById('friend-post')), 'none');
  assert.equal(displayOf(document.getElementById('nested-after-1')), 'none');
  assert.equal(displayOf(document.getElementById('nested-after-2')), 'none');
  assert.equal(displayOf(document.getElementById('later-section')), 'none');

  // Verify IntersectionObserver still delivers callbacks for elements above the marker
  // while suppressing elements below the marker.
  const delivered: string[] = [];
  new (dom.window as any).IntersectionObserver((entries: any[]) => {
    for (const entry of entries) delivered.push(entry.target.id);
  });
  const registered = observers[observers.length - 1]!;
  registered.cb([
    { target: document.getElementById('friend-post'), isIntersecting: true },
    { target: document.getElementById('nested-after-1'), isIntersecting: true },
  ], registered);
  assert.deepEqual(delivered, ['friend-post']);
  dom.window.close();
});

test('Instagram smart ad detection hides div-wrapped obfuscated, paid-partnership, and CTA ads without hiding friend posts', () => {
  const platform = getPlatform('instagram');
  const dom = runFixture(platform, `
    <html><body><main>
      <div id="feed-list">
        <div id="friend-card-1">
          <div><a href="/friend1/">friend1</a></div>
          <div><img alt="Friend photo" /></div>
          <div><button aria-label="Like">Like</button></div>
        </div>
        <div id="cookunity-split-ad">
          <div>
            <a href="/cookunity/">cookunity</a>
            <div><span>S</span><span style="display:none">x</span><span>p</span><span>o</span><span>n</span><span>s</span><span>o</span><span>r</span><span>e</span><span>d</span></div>
          </div>
          <div><img alt="CookUnity meals" /></div>
          <div><button aria-label="Like">Like</button></div>
        </div>
        <div id="cookunity-cta-ad">
          <div><a href="/cookunity/">cookunity</a></div>
          <div><img alt="CookUnity meals" /></div>
          <a href="https://l.instagram.com/?u=https%3A%2F%2Fcookunity.com">Order now</a>
          <div><button aria-label="Like">Like</button></div>
        </div>
        <div id="paid-partnership-ad">
          <div><a href="/creator/">creator</a><span>Paid partnership with CookUnity</span></div>
          <div><img alt="Sponsored meal" /></div>
          <div><button aria-label="Like">Like</button></div>
        </div>
        <div id="friend-card-2">
          <div><a href="/friend2/">friend2</a></div>
          <div><img alt="Friend 2 photo" /></div>
          <div><button aria-label="Like">Like</button></div>
        </div>
      </div>
    </main></body></html>
  `, defaults(platform));
  const document = dom.window.document;
  for (const id of ['cookunity-split-ad', 'cookunity-cta-ad', 'paid-partnership-ad']) {
    assert.equal(displayOf(document.getElementById(id)), 'none', id);
  }
  for (const id of ['friend-card-1', 'friend-card-2']) {
    assert.notEqual(displayOf(document.getElementById(id)), 'none', id);
  }
  dom.window.close();
});

test('Instagram profile bio external l.instagram.com link is not hidden as an ad', () => {
  const platform = getPlatform('instagram');
  const dom = runFixture(platform, `
    <html><body><main>
      <section id="profile-bio">
        <img alt="Avatar" />
        <a id="bio-link" href="https://l.instagram.com/?u=https%3A%2F%2Fexample.com">example.com</a>
        <button>Follow</button>
      </section>
    </main></body></html>
  `, defaults(platform), 'https://www.instagram.com/friend/');
  assert.notEqual(displayOf(dom.window.document.getElementById('profile-bio')), 'none');
  dom.window.close();
});

test('Instagram app-install modals and fixed banners are auto-dismissed and hidden without touching login dialogs', () => {
  const platform = getPlatform('instagram');
  const dom = new JSDOM(`
    <html><body style="overflow:hidden">
      <div id="upsell-backdrop" style="position:fixed">
        <div id="upsell-dialog" role="dialog" aria-modal="true">
          <h2>Use the Instagram app</h2>
          <p>Get the full experience in the app.</p>
          <a href="https://apps.apple.com/app/instagram/id389801252">Open app</a>
          <button id="not-now-btn">Not now</button>
        </div>
      </div>
      <div id="top-banner" style="position:fixed">
        <span>Instagram</span>
        <button id="open-app-btn">Open app</button>
      </div>
      <div id="login-dialog" role="dialog" aria-modal="true">
        <input type="password" name="password" />
        <button>Log in</button>
      </div>
    </body></html>
  `, { url: platform.url, runScripts: 'outside-only', pretendToBeVisual: true });

  let dismissed = false;
  dom.window.document.getElementById('not-now-btn')?.addEventListener('click', () => {
    dismissed = true;
  });
  (dom.window as any).ReactNativeWebView = { postMessage: () => undefined };
  dom.window.eval(createInjectionSource(platform, defaults(platform), false));
  (dom.window as any).__socialLiteApply();

  const document = dom.window.document;
  assert.equal(dismissed, true);
  assert.equal(displayOf(document.getElementById('upsell-backdrop')), 'none');
  assert.equal(displayOf(document.getElementById('top-banner')), 'none');
  assert.equal(document.body.style.overflow, '');
  assert.notEqual(displayOf(document.getElementById('login-dialog')), 'none');
  dom.window.close();
});

test('YouTube mobile ytm-* rules cover Shorts, recommendations, autoplay ended-suppression, end screens, and ads', () => {
  const platform = getPlatform('youtube');
  const dom = runFixture(platform, `
    <html><body>
      <ytm-mobile-topbar-renderer id="topbar" style="position:fixed">
        <button aria-label="YouTube Home">Home</button>
        <button aria-label="Search">Search</button>
        <a id="open-app" href="https://apps.apple.com/app/youtube">Open App</a>
      </ytm-mobile-topbar-renderer>
      <ytm-pivot-bar-renderer>
        <ytm-pivot-bar-item-renderer id="home-tab"><div role="tab">Home</div></ytm-pivot-bar-item-renderer>
        <ytm-pivot-bar-item-renderer id="shorts-nav"><div role="tab" class="pivot-shorts">Shorts</div></ytm-pivot-bar-item-renderer>
        <ytm-pivot-bar-item-renderer id="you-tab"><div role="tab">You</div></ytm-pivot-bar-item-renderer>
      </ytm-pivot-bar-renderer>
      <ytm-feed-filter-chip-bar-renderer id="chip-bar"></ytm-feed-filter-chip-bar-renderer>
      <ytm-reel-shelf-renderer id="shorts-shelf"></ytm-reel-shelf-renderer>
      <grid-shelf-view-model id="shorts-grid"><ytm-shorts-lockup-view-model></ytm-shorts-lockup-view-model></grid-shelf-view-model>
      <ytm-rich-section-renderer id="shorts-section"><a href="/shorts/123">Short</a></ytm-rich-section-renderer>
      <ytm-rich-section-renderer id="normal-section"><a href="/watch?v=1">Normal section</a></ytm-rich-section-renderer>
      <ytm-rich-item-renderer id="recommendation"></ytm-rich-item-renderer>
      <ytm-item-section-renderer id="comments-section"><span>Comments</span></ytm-item-section-renderer>
      <ytm-item-section-renderer id="related-section" section-identifier="related-items"><span>Related</span></ytm-item-section-renderer>
      <ytm-autonav-bar id="end-screen"></ytm-autonav-bar>
      <ytm-ad-slot-renderer id="ad"></ytm-ad-slot-renderer>
      <video id="video" autoplay></video>
    </body></html>
  `, defaults(platform));
  const document = dom.window.document;
  for (const id of ['open-app', 'shorts-nav', 'chip-bar', 'shorts-shelf', 'shorts-grid', 'shorts-section', 'recommendation', 'related-section', 'end-screen', 'ad']) {
    assert.equal(displayOf(document.getElementById(id)), 'none', id);
  }
  for (const id of ['topbar', 'home-tab', 'you-tab', 'normal-section', 'comments-section']) {
    assert.notEqual(displayOf(document.getElementById(id)), 'none', id);
  }
  const video = document.getElementById('video') as HTMLVideoElement;
  assert.equal(video.hasAttribute('autoplay'), false);
  assert.equal(video.autoplay, false);

  // Verify ended event is suppressed in capture phase so site autoplay-next handler doesn't fire
  let siteAutoplayRan = false;
  video.addEventListener('ended', () => {
    siteAutoplayRan = true;
  });
  video.dispatchEvent(new dom.window.Event('ended'));
  assert.equal(siteAutoplayRan, false);
  dom.window.close();
});

test('YouTube recommendations are not hidden on Subscriptions', () => {
  const platform = getPlatform('youtube');
  const dom = runFixture(platform, `
    <html><body><ytm-rich-item-renderer id="subscription"></ytm-rich-item-renderer></body></html>
  `, defaults(platform), 'https://m.youtube.com/feed/subscriptions');
  assert.notEqual(displayOf(dom.window.document.getElementById('subscription')), 'none');
  assert.equal(dom.window.document.documentElement.hasAttribute('data-sociallite-yt-home-hidden'), false);
  dom.window.close();
});

test('YouTube home suppresses ytm-continuation-item-renderer to prevent infinite loading loops', () => {
  const platform = getPlatform('youtube');
  const dom = new JSDOM(`
    <html><body>
      <ytm-rich-grid-renderer id="grid">
        <ytm-rich-item-renderer id="rec1"></ytm-rich-item-renderer>
        <ytm-continuation-item-renderer id="spinner"></ytm-continuation-item-renderer>
      </ytm-rich-grid-renderer>
    </body></html>
  `, { url: platform.url, runScripts: 'outside-only', pretendToBeVisual: true });

  const observers: Array<{ cb: (entries: any[], obs: any) => void }> = [];
  (dom.window as any).IntersectionObserver = class FakeIO {
    constructor(cb: (entries: any[], obs: any) => void) {
      observers.push({ cb });
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  (dom.window as any).ReactNativeWebView = { postMessage: () => undefined };
  dom.window.eval(createInjectionSource(platform, defaults(platform), false));
  (dom.window as any).__socialLiteApply();

  assert.equal(dom.window.document.documentElement.getAttribute('data-sociallite-yt-home-hidden'), 'true');
  assert.equal(displayOf(dom.window.document.getElementById('grid')), 'none');
  assert.equal(displayOf(dom.window.document.getElementById('spinner')), 'none');

  let called = false;
  new (dom.window as any).IntersectionObserver(() => {
    called = true;
  });
  observers[observers.length - 1]!.cb([
    { target: dom.window.document.getElementById('spinner'), isIntersecting: true },
  ], observers[observers.length - 1]);
  assert.equal(called, false);
  dom.window.close();
});

test('X and TikTok default-tab rules click Following when not already selected', () => {
  const xPlatform = getPlatform('x');
  const xDom = new JSDOM(`
    <html><body>
      <nav role="tablist">
        <button id="for-you" role="tab" aria-selected="true"><span>For you</span><span>For you</span></button>
        <button id="following" role="tab" aria-selected="false"><span>Following</span><span>Following</span></button>
        <button id="nba" role="tab" aria-selected="false"><span>NBA</span><span>NBA</span></button>
      </nav>
      <ul>
        <li id="trend-tech"><span>Technology · Trending</span><span>iPhone 18</span></li>
        <li id="trend-us"><span>Trending in United States</span><span>News</span></li>
        <li id="today-news"><span>Today's news</span><span>Headline</span></li>
        <li id="ad-post"><article><span>Ad</span></article></li>
        <li id="normal"><article>Normal</article></li>
      </ul>
    </body></html>
  `, { url: xPlatform.url, runScripts: 'outside-only', pretendToBeVisual: true });
  let xClicked = false;
  xDom.window.document.getElementById('following')?.addEventListener('click', () => { xClicked = true; });
  (xDom.window as any).ReactNativeWebView = { postMessage: () => undefined };
  xDom.window.eval(createInjectionSource(xPlatform, defaults(xPlatform), false));
  (xDom.window as any).__socialLiteApply();
  assert.equal(xClicked, true);
  for (const id of ['for-you', 'trend-tech', 'trend-us', 'today-news', 'ad-post']) {
    assert.equal(displayOf(xDom.window.document.getElementById(id)), 'none', id);
  }
  assert.notEqual(displayOf(xDom.window.document.getElementById('following')), 'none');
  assert.notEqual(displayOf(xDom.window.document.getElementById('nba')), 'none');
  assert.notEqual(displayOf(xDom.window.document.getElementById('normal')), 'none');
  xDom.window.close();

  const tiktokPlatform = getPlatform('tiktok');
  const tiktokDom = new JSDOM(`
    <html><body>
      <nav>
        <a id="for-you" href="/for-you" aria-selected="true">For You</a>
        <a id="following" href="/following" aria-selected="false">Following</a>
      </nav>
      <div id="loading">Loading</div>
    </body></html>
  `, { url: tiktokPlatform.url, runScripts: 'outside-only', pretendToBeVisual: true });
  let tiktokClicked = false;
  tiktokDom.window.document.getElementById('following')?.addEventListener('click', () => { tiktokClicked = true; });
  (tiktokDom.window as any).ReactNativeWebView = { postMessage: () => undefined };
  tiktokDom.window.eval(createInjectionSource(tiktokPlatform, defaults(tiktokPlatform), false));
  (tiktokDom.window as any).__socialLiteApply();
  assert.equal(tiktokClicked, true);
  assert.equal(displayOf(tiktokDom.window.document.getElementById('for-you')), 'none');
  assert.equal(displayOf(tiktokDom.window.document.getElementById('loading')), 'none');
  tiktokDom.window.close();
});

test('Reddit subscriptionsOnly works independently with shreddit-post without over-matching All links', () => {
  const platform = getPlatform('reddit');
  const settings: PlatformSettings = {
    ...defaults(platform),
    hideRecommendedPosts: false,
    subscriptionsOnly: true,
  };
  const dom = runFixture(platform, `
    <html><body>
      <nav>
        <a id="popular" href="/r/popular/">Popular</a>
        <a id="all" href="/r/all/">All</a>
        <a id="alligators" href="/r/alligators/">r/alligators</a>
        <button id="all-notifs" aria-label="All notifications">Bell</button>
      </nav>
      <main>
        <shreddit-post id="suggested-sub" recommendation-source="similar"><span>Because you visited r/coding</span></shreddit-post>
        <shreddit-post id="join-post"><span>Join</span><span>Post body</span></shreddit-post>
        <shreddit-post id="subscribed-post"><span>My subreddit post</span></shreddit-post>
      </main>
    </body></html>
  `, settings);
  const document = dom.window.document;
  for (const id of ['popular', 'all', 'suggested-sub', 'join-post']) {
    assert.equal(displayOf(document.getElementById(id)), 'none', id);
  }
  for (const id of ['alligators', 'all-notifs', 'subscribed-post']) {
    assert.notEqual(displayOf(document.getElementById(id)), 'none', id);
  }
  dom.window.close();
});

test('X, Facebook, LinkedIn, Snapchat, and Reddit rules have fixture coverage', () => {
  const fixtures: Array<{
    platform: PlatformDefinition;
    html: string;
    hidden: string[];
    visible: string[];
  }> = [
    {
      platform: getPlatform('x'),
      html: `<html><body><nav><div id="for-you" role="tab">For you</div><div id="following" role="tab" aria-selected="true">Following</div></nav><section id="trends"><span>Trending</span></section><section id="who"><span>Who to follow</span></section><article id="promoted"><span>Promoted</span></article><article id="normal">Normal</article></body></html>`,
      hidden: ['for-you', 'trends', 'who', 'promoted'],
      visible: ['following', 'normal'],
    },
    {
      platform: getPlatform('facebook'),
      html: `<html><body><nav><a id="reels" href="/reels/">Reels</a><a id="watch" href="/watch/">Watch</a><a id="home" href="/">Home</a></nav><article id="feed-reel"><a href="/reels/999/">Watch reel</a></article><article id="suggested"><span>Suggested for you</span></article><section id="market"><span>Marketplace</span></section><article id="sponsored"><span>Sponsored</span></article></body></html>`,
      hidden: ['reels', 'watch', 'feed-reel', 'suggested', 'market', 'sponsored'],
      visible: ['home'],
    },
    {
      platform: getPlatform('linkedin'),
      html: `<html><body><article id="promoted"><span>Promoted</span></article><article id="suggested"><span>Suggested for you</span></article><section id="people"><span>People you may know</span></section><article id="normal">Normal</article></body></html>`,
      hidden: ['promoted', 'suggested', 'people'],
      visible: ['normal'],
    },
    {
      platform: getPlatform('snapchat'),
      html: `<html><body><nav><a id="spotlight" href="/spotlight/">Spotlight</a><a id="discover" href="/discover/">Discover</a><a id="home" href="/">Home</a></nav></body></html>`,
      hidden: ['spotlight', 'discover'],
      visible: ['home'],
    },
    {
      platform: getPlatform('reddit'),
      html: `<html><body><nav><a id="popular" href="/popular/">Popular</a><a id="all" href="/all/">All</a><a id="sub" href="/r/javascript/">javascript</a></nav><article id="recommended"><span>Recommended</span></article><shreddit-ad-post id="promoted"><span>Promoted</span></shreddit-ad-post><article id="normal">Normal</article></body></html>`,
      hidden: ['popular', 'all', 'recommended', 'promoted'],
      visible: ['sub', 'normal'],
    },
  ];

  for (const fixture of fixtures) {
    const dom = runFixture(fixture.platform, fixture.html, defaults(fixture.platform));
    for (const id of fixture.hidden) {
      assert.equal(displayOf(dom.window.document.getElementById(id)), 'none', `${fixture.platform.id}: ${id}`);
    }
    for (const id of fixture.visible) {
      assert.notEqual(displayOf(dom.window.document.getElementById(id)), 'none', `${fixture.platform.id}: ${id}`);
    }
    dom.window.close();
  }
});
