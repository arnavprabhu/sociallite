export const colors = {
  background: '#FFFFFF',
  groupedBackground: '#F2F2F7',
  card: '#FFFFFF',
  badgeBackground: '#E5E5EA',
  text: '#000000',
  secondaryText: '#8E8E93',
  separator: '#C6C6C8',
  green: '#34C759',
  red: '#FF3B30',
  blue: '#007AFF',
  darkBackground: '#000000',
  darkGroupedBackground: '#000000',
  darkCard: '#1C1C1E',
  darkBadgeBackground: '#2C2C2E',
  darkText: '#FFFFFF',
  darkSecondaryText: '#98989D',
  darkSeparator: '#38383A',
};

export type Theme = typeof colors;

export function getPalette(dark: boolean) {
  return dark
    ? {
        background: colors.darkBackground,
        groupedBackground: colors.darkGroupedBackground,
        card: colors.darkCard,
        badgeBackground: colors.darkBadgeBackground,
        text: colors.darkText,
        secondaryText: colors.darkSecondaryText,
        separator: colors.darkSeparator,
        green: colors.green,
        red: colors.red,
        blue: colors.blue,
      }
    : {
        background: colors.background,
        groupedBackground: colors.groupedBackground,
        card: colors.card,
        badgeBackground: colors.badgeBackground,
        text: colors.text,
        secondaryText: colors.secondaryText,
        separator: colors.separator,
        green: colors.green,
        red: colors.red,
        blue: colors.blue,
      };
}
