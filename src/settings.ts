import { PLATFORMS } from './platforms';
import type {
  AppSettings,
  PlatformId,
  PlatformSettings,
  SettingValue,
} from './types';

export const SETTINGS_STORAGE_KEY = '@sociallite/settings/v1';

export function createDefaultAppSettings(): AppSettings {
  const platforms = {} as Record<PlatformId, PlatformSettings>;

  for (const platform of PLATFORMS) {
    platforms[platform.id] = Object.fromEntries(
      Object.entries(platform.defaultSettings).map(([key, value]) => [
        key,
        Array.isArray(value) ? [...value] : value,
      ]),
    );
  }

  return { platforms, debugOverlay: false };
}

export function isEnabled(settings: PlatformSettings, key: string): boolean {
  return settings[key] === true;
}

export function stringArray(settings: PlatformSettings, key: string): string[] {
  const value: SettingValue | undefined = settings[key];
  return Array.isArray(value) ? value : [];
}

