import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HomeScreen } from './src/components/HomeScreen';
import { SettingsSheet } from './src/components/SettingsSheet';
import { getPlatform } from './src/platforms';
import {
  createDefaultAppSettings,
  normalizeAppSettings,
  SETTINGS_STORAGE_KEY,
} from './src/settings';
import { getPalette } from './src/theme';
import type { AppSettings, PlatformId, SettingValue } from './src/types';
import { FilteredWebView } from './src/webview/FilteredWebView';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(createDefaultAppSettings);
  const [loaded, setLoaded] = useState(false);
  const [activePlatform, setActivePlatform] = useState<PlatformId | null>(null);
  const [settingsPlatform, setSettingsPlatform] = useState<PlatformId | null>(null);

  const dark = settings.darkMode;
  const palette = getPalette(dark);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(SETTINGS_STORAGE_KEY)
      .then((stored) => {
        if (!cancelled) setSettings(normalizeAppSettings(stored ? JSON.parse(stored) : null));
      })
      .catch((error: unknown) => {
        console.warn('Could not restore SocialLite settings', error);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings)).catch((error: unknown) => {
      console.warn('Could not save SocialLite settings', error);
    });
  }, [loaded, settings]);

  const updateSetting = useCallback((platformId: PlatformId, key: string, value: SettingValue) => {
    setSettings((previous) => ({
      ...previous,
      platforms: {
        ...previous.platforms,
        [platformId]: {
          ...previous.platforms[platformId],
          [key]: value,
        },
      },
    }));
  }, []);

  const toggleDebug = useCallback((value: boolean) => {
    setSettings((previous) => ({ ...previous, debugOverlay: value }));
  }, []);

  const toggleDarkMode = useCallback((value: boolean) => {
    setSettings((previous) => ({ ...previous, darkMode: value }));
  }, []);

  const openPlatform = useCallback((platformId: PlatformId) => {
    setActivePlatform(platformId);
  }, []);

  const closePlatform = useCallback(() => {
    setActivePlatform(null);
  }, []);

  const openSettings = useCallback((platformId: PlatformId) => {
    setSettingsPlatform(platformId);
  }, []);

  const closeSettings = useCallback(() => {
    setSettingsPlatform(null);
  }, []);

  if (!loaded) {
    return (
      <SafeAreaProvider>
        <View style={[styles.loading, { backgroundColor: palette.background }]}>
          <ActivityIndicator color={palette.blue} />
        </View>
      </SafeAreaProvider>
    );
  }

  const activeDefinition = activePlatform ? getPlatform(activePlatform) : null;
  const settingsDefinition = settingsPlatform ? getPlatform(settingsPlatform) : null;

  return (
    <SafeAreaProvider>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={[styles.root, { backgroundColor: palette.background }]}>
        {activeDefinition ? (
          <FilteredWebView
            key={`webview-${activeDefinition.id}`}
            platform={activeDefinition}
            settings={settings.platforms[activeDefinition.id]}
            debugOverlay={settings.debugOverlay}
            dark={dark}
            onClose={closePlatform}
            onOpenSettings={() => openSettings(activeDefinition.id)}
          />
        ) : (
          <HomeScreen
            settings={settings}
            dark={dark}
            onOpenPlatform={openPlatform}
            onOpenSettings={openSettings}
            onToggleDebug={toggleDebug}
            onToggleDarkMode={toggleDarkMode}
          />
        )}
        {settingsDefinition ? (
          <SettingsSheet
            key={`settings-${settingsDefinition.id}`}
            platform={settingsDefinition}
            values={settings.platforms[settingsDefinition.id]}
            debugOverlay={settings.debugOverlay}
            dark={dark}
            onClose={closeSettings}
            onChange={(key, value) => updateSetting(settingsDefinition.id, key, value)}
            onToggleDebug={toggleDebug}
            onToggleDarkMode={toggleDarkMode}
          />
        ) : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
