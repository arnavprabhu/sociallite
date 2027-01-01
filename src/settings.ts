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

  return { platforms, debugOverlay: false, darkMode: true };
}

export function isEnabled(settings: PlatformSettings, key: string): boolean {
  return settings[key] === true;
}

export function stringArray(settings: PlatformSettings, key: string): string[] {
  const value: SettingValue | undefined = settings[key];
  return Array.isArray(value) ? value : [];
}

function isPlatformSettings(value: unknown): value is PlatformSettings {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.values(value).every(
    (entry) => typeof entry === 'boolean' ||
      (Array.isArray(entry) && entry.every((item) => typeof item === 'string')),
  );
}

/** Merge newly added defaults with persisted values and discard malformed data. */
export function normalizeAppSettings(value: unknown): AppSettings {
  const defaults = createDefaultAppSettings();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return defaults;

  const candidate = value as { platforms?: unknown; debugOverlay?: unknown; darkMode?: unknown };
  if (candidate.platforms && typeof candidate.platforms === 'object') {
    for (const platform of PLATFORMS) {
      const stored = (candidate.platforms as Record<string, unknown>)[platform.id];
      if (!isPlatformSettings(stored)) continue;
      for (const [key, defaultValue] of Object.entries(platform.defaultSettings)) {
        const storedValue = stored[key];
        if (typeof defaultValue === 'boolean' && typeof storedValue === 'boolean') {
          defaults.platforms[platform.id][key] = storedValue;
        }
        if (Array.isArray(defaultValue) && Array.isArray(storedValue) &&
            storedValue.every((item) => typeof item === 'string')) {
          defaults.platforms[platform.id][key] = [...storedValue];
        }
      }
    }
  }

  if (typeof candidate.debugOverlay === 'boolean') {
    defaults.debugOverlay = candidate.debugOverlay;
  }
  if (typeof candidate.darkMode === 'boolean') {
    defaults.darkMode = candidate.darkMode;
  }
  return defaults;
}

export function platformActive(platformId: PlatformId, settings: PlatformSettings): boolean {
  const platform = PLATFORMS.find((item) => item.id === platformId);
  if (!platform) return false;
  return platform.settings.some((definition) => isEnabled(settings, definition.key));
}
