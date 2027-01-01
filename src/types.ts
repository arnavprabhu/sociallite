export const PLATFORM_IDS = [
  'instagram',
  'youtube',
  'x',
  'tiktok',
  'facebook',
  'linkedin',
  'snapchat',
  'reddit',
] as const;

export type PlatformId = (typeof PLATFORM_IDS)[number];
export type SettingValue = boolean | string[];
export type PlatformSettings = Record<string, SettingValue>;

export interface AppSettings {
  platforms: Record<PlatformId, PlatformSettings>;
  debugOverlay: boolean;
  darkMode: boolean;
}

export interface SettingDefinition {
  key: string;
  label: string;
  info: string;
  badge?: 'Beta' | 'New';
  section?: 'blocking' | 'settings';
}

export interface RouteRule {
  /** A regular-expression source matched against the URL pathname. */
  pattern: string;
  setting: string;
  /** Allow an individual reel only while the current page is a DM thread. */
  allowDmReel?: boolean;
}

export type FilterScope = 'all' | 'home' | 'explore';
export type FilterMode =
  | 'hide'
  | 'ad-detect'
  | 'favorites-only'
  | 'hide-feed'
  | 'end-feed'
  | 'infinite-scroll'
  | 'autoplay'
  | 'default-tab';

export interface FilterRule {
  id: string;
  setting: string;
  selectors?: string[];
  /** Regular-expression sources tested against individual text nodes. */
  textPatterns?: string[];
  /** Optional closest() selector used to hide a whole card or navigation item. */
  container?: string;
  /** Only apply a selector rule when this descendant exists. */
  has?: string;
  /** Skip a selector rule when this descendant exists (e.g. skip carousels). */
  notHas?: string;
  scope?: FilterScope;
  mode?: FilterMode;
  accountSelector?: string;
  listKey?: string;
  endMarkers?: string[];
  tabText?: string;
}

export interface PlatformDefinition {
  id: PlatformId;
  name: string;
  url: string;
  origin: string;
  userAgent: string;
  accent: string;
  settings: SettingDefinition[];
  defaultSettings: PlatformSettings;
  rules: FilterRule[];
  routes: RouteRule[];
}

export interface WebViewSettingsMessage {
  type: 'sociallite:settings';
  settings: PlatformSettings;
  debugOverlay: boolean;
}

export interface WebViewRouteMessage {
  type: 'sociallite:route';
  url: string;
}

export type WebViewMessage = WebViewSettingsMessage | WebViewRouteMessage;
