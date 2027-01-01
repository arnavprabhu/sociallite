import { facebook } from './rules/facebook';
import { instagram } from './rules/instagram';
import { linkedin } from './rules/linkedin';
import { reddit } from './rules/reddit';
import { snapchat } from './rules/snapchat';
import { tiktok } from './rules/tiktok';
import { x } from './rules/x';
import { youtube } from './rules/youtube';
import type { PlatformDefinition, PlatformId } from './types';

export const PLATFORMS: readonly PlatformDefinition[] = [
  instagram,
  youtube,
  x,
  tiktok,
  facebook,
  linkedin,
  snapchat,
  reddit,
];

export function getPlatform(id: PlatformId): PlatformDefinition {
  const platform = PLATFORMS.find((item) => item.id === id);
  if (!platform) throw new Error(`Unknown platform: ${id}`);
  return platform;
}
