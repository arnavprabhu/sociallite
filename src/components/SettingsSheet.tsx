import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isEnabled, stringArray } from '../settings';
import { colors, getPalette } from '../theme';
import type {
  PlatformDefinition,
  PlatformSettings,
  SettingDefinition,
  SettingValue,
} from '../types';

interface SettingsSheetProps {
  platform: PlatformDefinition;
  values: PlatformSettings;
  debugOverlay: boolean;
  dark: boolean;
  onClose: () => void;
  onChange: (key: string, value: SettingValue) => void;
  onToggleDebug: (value: boolean) => void;
  onToggleDarkMode: (value: boolean) => void;
}

interface SettingRowProps {
  definition: SettingDefinition;
  value: boolean;
  dark: boolean;
  last: boolean;
  onChange: (value: boolean) => void;
}

export function SettingsSheet({ platform, dark, onClose }: SettingsSheetProps) {
  const palette = getPalette(dark);
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.groupedBackground }]} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: palette.separator }]}>
          <View style={styles.headerSpacer} />
          <Text style={[styles.headerTitle, { color: palette.text }]}>{platform.name}</Text>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.doneButton}>
            <Text style={[styles.doneText, { color: colors.blue }]}>Done</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
  },
  headerSpacer: {
    width: 64,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '700',
  },
  doneButton: {
    width: 64,
    alignItems: 'flex-end',
    paddingVertical: 10,
  },
  doneText: {
    fontSize: 17,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 36,
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 8,
    marginLeft: 12,
  },
  group: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  rowWrapper: {
    paddingLeft: 16,
  },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 16,
  },
  rowLabelGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  rowLabel: {
    fontSize: 16,
    fontWeight: '400',
  },
  badge: {
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 7,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  infoButton: {
    paddingHorizontal: 8,
  },
  favoriteInputRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 10,
  },
  addText: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 12,
  },
  emptyFavorites: {
    fontSize: 13,
    lineHeight: 18,
    padding: 16,
  },
  favoriteRow: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginLeft: 16,
    paddingRight: 16,
  },
  favoriteName: {
    fontSize: 16,
  },
});
