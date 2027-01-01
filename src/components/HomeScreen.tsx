import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PLATFORMS } from '../platforms';
import { platformActive } from '../settings';
import { colors, getPalette } from '../theme';
import type { AppSettings, PlatformDefinition, PlatformId } from '../types';
import { PlatformIcon } from './PlatformIcon';

interface HomeScreenProps {
  settings: AppSettings;
  dark: boolean;
  onOpenPlatform: (id: PlatformId) => void;
  onOpenSettings: (id: PlatformId) => void;
  onToggleDebug: (value: boolean) => void;
  onToggleDarkMode: (value: boolean) => void;
}

interface PlatformCardProps {
  platform: PlatformDefinition;
  active: boolean;
  dark: boolean;
  onOpen: () => void;
  onSettings: () => void;
}

function PlatformCard({ platform, active, dark, onOpen, onSettings }: PlatformCardProps) {
  const palette = getPalette(dark);
  return (
    <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.separator }]}>
      <Pressable
        accessibilityLabel={`${platform.name}, blocking ${active ? 'on' : 'off'}`}
        accessibilityHint="Opens the mobile website. Long press for settings."
        accessibilityRole="button"
        onPress={onOpen}
        onLongPress={onSettings}
        style={styles.cardPressable}
      >
        <PlatformIcon platformId={platform.id} accent={platform.accent} size={66} />
        <Text style={[styles.platformName, { color: palette.text }]}>{platform.name}</Text>
      </Pressable>
      <View style={[styles.badge, { backgroundColor: active ? colors.green : colors.red }]}>
        <Text style={styles.badgeText}>{active ? 'ON' : 'OFF'}</Text>
      </View>
      <Pressable
        accessibilityLabel={`${platform.name} settings`}
        accessibilityRole="button"
        onPress={onSettings}
        style={styles.gear}
        hitSlop={8}
      >
        <Ionicons name="settings-outline" size={19} color={palette.secondaryText} />
      </Pressable>
    </View>
  );
}

export function HomeScreen({
  settings,
  dark,
  onOpenPlatform,
  onOpenSettings,
  onToggleDebug,
  onToggleDarkMode,
}: HomeScreenProps) {
  const palette = getPalette(dark);
  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <View style={styles.brandRow}>
              <Image
                source={require('../../assets/icon.png')}
                style={[styles.brandLogo, { borderColor: palette.separator }]}
                accessibilityIgnoresInvertColors
              />
              <Text style={[styles.title, { color: palette.text }]}>SocialLite</Text>
            </View>
            <Text style={[styles.subtitle, { color: palette.secondaryText }]}>
              Friends only. Fewer endless feeds.
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityLabel={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              accessibilityRole="button"
              onPress={() => onToggleDarkMode(!dark)}
              style={[styles.themeButton, { backgroundColor: palette.card, borderColor: palette.separator }]}
              hitSlop={6}
            >
              <Ionicons
                name={dark ? 'moon' : 'sunny-outline'}
                size={16}
                color={palette.text}
              />
            </Pressable>
            <View style={styles.debugControl}>
              <Text style={[styles.debugLabel, { color: palette.text }]}>Debug</Text>
              <Switch
                accessibilityLabel="Debug overlay"
                value={settings.debugOverlay}
                onValueChange={onToggleDebug}
                trackColor={{ false: palette.separator, true: colors.green }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </View>
        <View style={styles.grid}>
          {PLATFORMS.map((platform) => (
            <PlatformCard
              key={platform.id}
              platform={platform}
              active={platformActive(platform.id, settings.platforms[platform.id])}
              dark={dark}
              onOpen={() => onOpenPlatform(platform.id)}
              onSettings={() => onOpenSettings(platform.id)}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 26,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandLogo: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 5,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 5,
  },
  themeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  debugControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  debugLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    width: '48%',
    minHeight: 158,
    marginBottom: 16,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  cardPressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingTop: 24,
    paddingBottom: 24,
  },
  platformName: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 13,
  },
  badge: {
    position: 'absolute',
    top: 10,
    right: 10,
    minWidth: 34,
    height: 20,
    paddingHorizontal: 7,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  gear: {
    position: 'absolute',
    right: 10,
    bottom: 9,
    padding: 3,
  },
});
