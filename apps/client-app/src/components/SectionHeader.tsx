import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../lib/icons';
import { colors, fonts } from '../lib/theme';

interface Props {
  title: string;
  actionLabel?: string;
  onAction?(): void;
  secondaryActionLabel?: string;
  onSecondaryAction?(): void;
  secondaryBusy?: boolean;
}

/** Section title with optional primary/secondary actions (e.g. View all + Near me). */
export default function SectionHeader({
  title,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  secondaryBusy,
}: Props) {
  return (
    <View style={styles.row}>
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>
      <View style={styles.actions}>
        {secondaryActionLabel ? (
          <Pressable
            style={styles.action}
            onPress={onSecondaryAction}
            hitSlop={10}
            disabled={secondaryBusy}
            accessibilityRole="button"
            accessibilityLabel={secondaryActionLabel}
            accessibilityState={{ busy: Boolean(secondaryBusy) }}
          >
            <Text style={styles.secondaryText}>{secondaryActionLabel}</Text>
          </Pressable>
        ) : null}
        {actionLabel ? (
          <Pressable
            style={styles.action}
            onPress={onAction}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
          >
            <Text style={styles.actionText}>{actionLabel}</Text>
            <Icon name="ph-caret-right" size={11} color={colors.success} weight="bold" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    flex: 1,
    fontSize: 15.5,
    lineHeight: 20,
    fontFamily: fonts.bold,
    color: colors.text,
    letterSpacing: -0.18,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 0 },
  action: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 3 },
  actionText: { fontSize: 11.5, fontFamily: fonts.semibold, color: colors.success },
  secondaryText: { fontSize: 11.5, fontFamily: fonts.semibold, color: colors.green800 },
});
