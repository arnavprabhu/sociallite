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

function SettingRow({ definition, value, dark, last, onChange }: SettingRowProps) {
  const palette = getPalette(dark);
  return (
    <View style={[styles.rowWrapper, { backgroundColor: palette.card }]}>
      <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.separator }]}>
        <View style={styles.rowLabelGroup}>
          <Text style={[styles.rowLabel, { color: palette.text }]}>{definition.label}</Text>
          {definition.badge ? (
            <View style={[styles.badge, { backgroundColor: palette.badgeBackground }]}>
              <Text style={[styles.badgeText, { color: palette.secondaryText }]}>{definition.badge}</Text>
            </View>
          ) : null}
        </View>
        <Pressable
          accessibilityLabel={`${definition.label} information`}
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => Alert.alert(definition.label, definition.info)}
          style={styles.infoButton}
        >
          <Ionicons name="information-circle-outline" size={21} color={colors.blue} />
        </Pressable>
        <Switch
          accessibilityLabel={definition.label}
          value={value}
          onValueChange={onChange}
          trackColor={{ false: palette.separator, true: colors.green }}
          thumbColor="#FFFFFF"
        />
      </View>
    </View>
  );
}

function normalizeUsername(value: string): string {
  return value.trim().replace(/^@+/, '').replace(/\/+$/, '').toLowerCase();
}

export function SettingsSheet({
  platform,
  values,
  debugOverlay,
  dark,
  onClose,
  onChange,
  onToggleDebug,
  onToggleDarkMode,
}: SettingsSheetProps) {
  const palette = getPalette(dark);
  const [draftUsername, setDraftUsername] = useState('');
  const blocking = platform.settings.filter((definition) => definition.section !== 'settings');
  const additional = platform.settings.filter((definition) => definition.section === 'settings');
  const favorites = stringArray(values, 'instagramFavorites');

  const addFavorite = () => {
    const username = normalizeUsername(draftUsername);
    if (!username) return;
    if (!favorites.includes(username)) {
      onChange('instagramFavorites', [...favorites, username]);
    }
    setDraftUsername('');
  };

  const renderSection = (title: string, definitions: SettingDefinition[]) => {
    if (definitions.length === 0) return null;
    return (
      <View style={styles.section} key={title}>
        <Text style={[styles.sectionTitle, { color: palette.secondaryText }]}>{title}</Text>
        <View style={[styles.group, { backgroundColor: palette.card }]}>
          {definitions.map((definition, index) => (
            <SettingRow
              key={definition.key}
              definition={definition}
              value={isEnabled(values, definition.key)}
              dark={dark}
              last={index === definitions.length - 1}
              onChange={(value) => onChange(definition.key, value)}
            />
          ))}
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.groupedBackground }]} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.header, { borderBottomColor: palette.separator }]}>
            <View style={styles.headerSpacer} />
            <Text style={[styles.headerTitle, { color: palette.text }]}>{platform.name}</Text>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.doneButton}>
              <Text style={[styles.doneText, { color: colors.blue }]}>Done</Text>
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {renderSection('Blocking', blocking)}
            {renderSection('SETTINGS', additional)}

            {platform.id === 'instagram' && isEnabled(values, 'favorites') ? (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: palette.secondaryText }]}>FAVORITES LIST</Text>
                <View style={[styles.group, { backgroundColor: palette.card }]}>
                  <View style={[styles.favoriteInputRow, { borderBottomColor: palette.separator }]}>
                    <TextInput
                      accessibilityLabel="Favorite username"
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder="Add a username"
                      placeholderTextColor={palette.secondaryText}
                      returnKeyType="done"
                      value={draftUsername}
                      onChangeText={setDraftUsername}
                      onSubmitEditing={addFavorite}
                      style={[styles.input, { color: palette.text }]}
                    />
                    <Pressable accessibilityRole="button" onPress={addFavorite} hitSlop={8}>
                      <Text style={[styles.addText, { color: colors.blue }]}>Add</Text>
                    </Pressable>
                  </View>
                  {favorites.length === 0 ? (
                    <Text style={[styles.emptyFavorites, { color: palette.secondaryText }]}>
                      Add usernames to show only those accounts in your feed.
                    </Text>
                  ) : null}
                  {favorites.map((username, index) => (
                    <View
                      key={username}
                      style={[
                        styles.favoriteRow,
                        index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.separator },
                      ]}
                    >
                      <Text style={[styles.favoriteName, { color: palette.text }]}>@{username}</Text>
                      <Pressable
                        accessibilityLabel={`Remove ${username} from favorites`}
                        accessibilityRole="button"
                        hitSlop={8}
                        onPress={() => onChange('instagramFavorites', favorites.filter((item) => item !== username))}
                      >
                        <Ionicons name="close-circle" size={21} color={palette.secondaryText} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: palette.secondaryText }]}>APP & DEVELOPER</Text>
              <View style={[styles.group, { backgroundColor: palette.card }]}>
                <View style={[styles.rowWrapper, { backgroundColor: palette.card }]}>
                  <View style={[styles.row, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.separator }]}>
                    <Text style={[styles.rowLabel, styles.flex, { color: palette.text }]}>Dark mode</Text>
                    <Switch
                      accessibilityLabel="Dark mode"
                      value={dark}
                      onValueChange={onToggleDarkMode}
                      trackColor={{ false: palette.separator, true: colors.green }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                </View>
                <View style={[styles.rowWrapper, { backgroundColor: palette.card }]}>
                  <View style={styles.row}>
                    <Text style={[styles.rowLabel, styles.flex, { color: palette.text }]}>Debug overlay</Text>
                    <Switch
                      accessibilityLabel="Debug overlay"
                      value={debugOverlay}
                      onValueChange={onToggleDebug}
                      trackColor={{ false: palette.separator, true: colors.green }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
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
