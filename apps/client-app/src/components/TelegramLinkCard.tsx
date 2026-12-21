import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import * as api from '../api';
import { ENABLE_TELEGRAM_LINK } from '../lib/feature-flags';
import { Icon } from '../lib/icons';
import { useLabels } from '../lib/labels';
import { colors, fonts, radius } from '../lib/theme';
import { useAppStore } from '../store/appStore';

interface Props {
  /** Compact variant for inbox / join success. */
  compact?: boolean;
}

/**
 * Prominent Telegram link status + CTA for provider surfaces.
 * Hidden entirely when the client feature flag is off.
 */
export default function TelegramLinkCard({ compact = false }: Props) {
  const labels = useLabels();
  const t = labels.contactApproval;
  const showToast = useAppStore((s) => s.showToast);
  const activeSession = useAppStore((s) => s.activeSession);
  const qc = useQueryClient();

  const enabled = ENABLE_TELEGRAM_LINK && activeSession === 'provider';

  const query = useQuery({
    queryKey: ['telegram-link-status'],
    queryFn: () => api.fetchTelegramLinkStatus(),
    enabled,
  });

  const mint = useMutation({
    mutationFn: () => api.mintTelegramLinkToken(),
    onSuccess: async (token) => {
      await qc.invalidateQueries({ queryKey: ['telegram-link-status'] });
      try {
        const can = await Linking.canOpenURL(token.deep_link);
        if (!can) {
          showToast(t.telegramOpenFailed, 'ph-warning-circle');
          return;
        }
        await Linking.openURL(token.deep_link);
      } catch {
        showToast(t.telegramOpenFailed, 'ph-warning-circle');
      }
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : t.telegramMintFailed, 'ph-warning-circle');
    },
  });

  const revoke = useMutation({
    mutationFn: () => api.revokeTelegramLink(),
    onSuccess: async () => {
      showToast(t.telegramRevokedToast, 'ph-check-circle');
      await qc.invalidateQueries({ queryKey: ['telegram-link-status'] });
    },
    onError: () => {
      showToast(labels.errors.unknownMessage, 'ph-warning-circle');
    },
  });

  if (!ENABLE_TELEGRAM_LINK) return null;
  if (activeSession !== 'provider') return null;

  const status = query.data?.status ?? 'unlinked';
  const botConfigured = query.data?.bot_configured !== false;

  const statusLabel =
    status === 'linked'
      ? t.telegramLinked
      : status === 'pending'
        ? t.telegramPending
        : status === 'revoked'
          ? t.telegramRevoked
          : t.telegramUnlinked;

  const primaryCta =
    status === 'linked' || status === 'pending' ? t.telegramCtaRebind : t.telegramCtaLink;

  return (
    <View style={[styles.card, compact && styles.compact]} accessibilityRole="summary">
      <View style={styles.header}>
        <View style={styles.iconBubble}>
          <Icon name="ph-telegram-logo" size={18} color={colors.green800} weight="fill" />
        </View>
        <View style={styles.textCol}>
          <Text style={styles.title}>{t.telegramTitle}</Text>
          <Text style={styles.status}>{statusLabel}</Text>
        </View>
      </View>
      {!compact ? <Text style={styles.help}>{t.telegramHelp}</Text> : null}
      {!botConfigured ? <Text style={styles.warn}>{t.telegramBotOff}</Text> : null}
      <View style={styles.actions}>
        <Pressable
          style={[styles.primary, (!botConfigured || mint.isPending) && styles.disabled]}
          disabled={!botConfigured || mint.isPending || revoke.isPending}
          onPress={() => mint.mutate()}
          accessibilityRole="button"
          accessibilityLabel={primaryCta}
        >
          <Text style={styles.primaryText}>{primaryCta}</Text>
        </Pressable>
        {(status === 'linked' || status === 'pending') && (
          <Pressable
            style={[styles.secondary, revoke.isPending && styles.disabled]}
            disabled={revoke.isPending || mint.isPending}
            onPress={() => revoke.mutate()}
            accessibilityRole="button"
            accessibilityLabel={t.telegramCtaRevoke}
          >
            <Text style={styles.secondaryText}>{t.telegramCtaRevoke}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  compact: { padding: 12, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  status: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  help: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, lineHeight: 18 },
  warn: { fontFamily: fonts.medium, fontSize: 12, color: colors.goldText },
  actions: { flexDirection: 'row', gap: 8 },
  primary: {
    flex: 1,
    backgroundColor: colors.green800,
    borderRadius: radius.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontFamily: fonts.semibold, fontSize: 13 },
  secondary: {
    flex: 1,
    borderRadius: radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  secondaryText: { color: colors.danger, fontFamily: fonts.semibold, fontSize: 13 },
  disabled: { opacity: 0.5 },
});
