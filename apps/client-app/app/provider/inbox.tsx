import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  acceptContactRequest,
  declineContactRequest,
  fetchProviderContactInbox,
  fetchProviderContactRequest,
} from '../../src/api';
import type { ContactRequestRow } from '../../src/api/serrale/contact';
import EmptyState from '../../src/components/EmptyState';
import ErrorBlock from '../../src/components/ErrorBlock';
import ScreenHeader from '../../src/components/ScreenHeader';
import TelegramLinkCard from '../../src/components/TelegramLinkCard';
import { SkeletonProviderList } from '../../src/components/Skeleton';
import {
  canActOnContactRequest,
  contactActionBlockReason,
  formatCountdown,
  msUntilExpiry,
} from '../../src/lib/contact-request-status';
import { ENABLE_TELEGRAM_LINK } from '../../src/lib/feature-flags';
import { Icon } from '../../src/lib/icons';
import { useLabels } from '../../src/lib/labels';
import { inboxRequestRoute, savePendingNav } from '../../src/lib/pending-nav';
import { colors, fonts, radius } from '../../src/lib/theme';
import { useAppStore } from '../../src/store/appStore';

function blockBadge(
  reason: ReturnType<typeof contactActionBlockReason>,
  t: ReturnType<typeof useLabels>['contactApproval'],
): string | null {
  if (reason === 'expired') return t.expiredBadge;
  if (reason === 'paused') return t.pausedBadge;
  if (reason === 'blocked') return t.blockedBadge;
  if (reason === 'already_acted') return t.alreadyActedBadge;
  return null;
}

export default function ProviderContactInboxScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ requestId?: string }>();
  const requestId = typeof params.requestId === 'string' ? params.requestId : '';
  const labels = useLabels();
  const t = labels.contactApproval;
  const showToast = useAppStore((s) => s.showToast);
  const activeSession = useAppStore((s) => s.activeSession);
  const lang = useAppStore((s) => s.lang);
  const qc = useQueryClient();

  useEffect(() => {
    if (activeSession === 'provider') return;
    if (!requestId) return;
    // Expired session deep-link: stash resume target and send to provider OTP.
    void savePendingNav(inboxRequestRoute(requestId), requestId).then(() => {
      router.replace({
        pathname: '/auth/login',
        params: { role: 'provider', next: inboxRequestRoute(requestId) },
      });
    });
  }, [activeSession, requestId, router]);

  const query = useQuery({
    queryKey: ['provider-contact-inbox', requestId || 'pending'],
    queryFn: async () => {
      if (requestId) {
        try {
          const detail = await fetchProviderContactRequest(requestId);
          return { requests: [detail.request], total: 1, focused: true as const };
        } catch {
          const inbox = await fetchProviderContactInbox();
          const found = inbox.requests.find((r) => r.id === requestId);
          return {
            requests: found ? [found, ...inbox.requests.filter((r) => r.id !== requestId)] : inbox.requests,
            total: inbox.total,
            focused: !!found,
          };
        }
      }
      const inbox = await fetchProviderContactInbox();
      return { ...inbox, focused: false as const };
    },
    enabled: activeSession === 'provider',
  });

  const accept = useMutation({
    mutationFn: (id: string) => acceptContactRequest(id),
    onSuccess: async () => {
      showToast(t.acceptedToast, 'ph-check-circle');
      await qc.invalidateQueries({ queryKey: ['provider-contact-inbox'] });
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : t.acceptFailed, 'ph-warning-circle');
    },
  });

  const decline = useMutation({
    mutationFn: (id: string) => declineContactRequest(id),
    onSuccess: async () => {
      showToast(t.declinedToast, 'ph-check-circle');
      await qc.invalidateQueries({ queryKey: ['provider-contact-inbox'] });
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : t.declineFailed, 'ph-warning-circle');
    },
  });

  const requests = useMemo(() => query.data?.requests ?? [], [query.data?.requests]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title={t.inboxTitle} onBack={() => router.back()} />
      {activeSession !== 'provider' ? (
        <View style={styles.pad}>
          <EmptyState
            icon="ph-tray"
            circle={colors.goldSoft}
            iconColor={colors.goldText}
            title={t.inboxLoginTitle}
            text={t.inboxLoginText}
          />
        </View>
      ) : query.isLoading ? (
        <View style={styles.pad}>
          <SkeletonProviderList count={3} />
        </View>
      ) : query.isError ? (
        <View style={styles.pad}>
          <ErrorBlock error={query.error} onRetry={() => query.refetch()} />
        </View>
      ) : requests.length === 0 ? (
        <View style={styles.pad}>
          {ENABLE_TELEGRAM_LINK ? (
            <View style={styles.telegramPad}>
              <TelegramLinkCard compact />
            </View>
          ) : null}
          <EmptyState
            icon="ph-chat-circle-dots"
            circle={colors.soft}
            iconColor={colors.green800}
            title={t.inboxEmptyTitle}
            text={t.inboxEmptyText}
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {ENABLE_TELEGRAM_LINK ? <TelegramLinkCard compact /> : null}
          {requests.map((req) => (
            <RequestCard
              key={req.id}
              req={req}
              focused={!!requestId && req.id === requestId}
              lang={lang}
              t={t}
              busy={accept.isPending || decline.isPending}
              onAccept={() => accept.mutate(req.id)}
              onDecline={() => decline.mutate(req.id)}
            />
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function RequestCard({
  req,
  focused,
  lang,
  t,
  busy,
  onAccept,
  onDecline,
}: {
  req: ContactRequestRow;
  focused: boolean;
  lang: 'en' | 'am';
  t: ReturnType<typeof useLabels>['contactApproval'];
  busy: boolean;
  onAccept(): void;
  onDecline(): void;
}) {
  const block = contactActionBlockReason({
    status: req.status,
    expiresAt: req.expires_at,
    providerPaused: !!req.provider_paused,
    pairBlocked: !!req.pair_blocked,
    actionBlockedReason: req.action_blocked_reason ?? null,
  });
  const actionable = canActOnContactRequest({
    status: req.status,
    expiresAt: req.expires_at,
    providerPaused: !!req.provider_paused,
    pairBlocked: !!req.pair_blocked,
    actionBlockedReason: req.action_blocked_reason ?? null,
  });
  const badge = blockBadge(block, t);
  const countdown = formatCountdown(msUntilExpiry(req.expires_at), lang);

  return (
    <View style={[styles.card, focused && styles.cardFocused]}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{req.customer_display_name || t.inboxTitle}</Text>
        {req.customer_verified ? (
          <Text style={styles.verified}>{t.verifiedCustomer}</Text>
        ) : null}
      </View>
      <Text style={styles.meta}>
        {[req.service, req.general_area, req.preferred_time].filter(Boolean).join(' · ')}
      </Text>
      {countdown ? <Text style={styles.countdown}>{countdown}</Text> : null}
      {badge ? <Text style={styles.badge}>{badge}</Text> : null}
      {!actionable ? <Text style={styles.disabledHint}>{t.actionsDisabled}</Text> : null}
      <View style={styles.actions}>
        <Pressable
          style={[styles.accept, (!actionable || busy) && styles.disabled]}
          disabled={!actionable || busy}
          onPress={onAccept}
          accessibilityRole="button"
          accessibilityState={{ disabled: !actionable || busy }}
          accessibilityLabel={t.accept}
        >
          <Icon name="ph-check" size={16} color="#fff" weight="bold" />
          <Text style={styles.actionText}>{t.accept}</Text>
        </Pressable>
        <Pressable
          style={[styles.decline, (!actionable || busy) && styles.disabled]}
          disabled={!actionable || busy}
          onPress={onDecline}
          accessibilityRole="button"
          accessibilityState={{ disabled: !actionable || busy }}
          accessibilityLabel={t.decline}
        >
          <Icon name="ph-x" size={16} color={colors.danger} weight="bold" />
          <Text style={styles.declineText}>{t.decline}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 20 },
  telegramPad: { marginBottom: 12 },
  list: { padding: 16, gap: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  cardFocused: { borderColor: colors.green800, borderWidth: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  verified: { fontFamily: fonts.medium, fontSize: 11, color: colors.green800 },
  meta: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  countdown: { fontFamily: fonts.medium, fontSize: 12, color: colors.goldText },
  badge: { fontFamily: fonts.semibold, fontSize: 12, color: colors.danger },
  disabledHint: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  accept: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.green800,
    borderRadius: radius.md,
    paddingVertical: 10,
  },
  decline: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionText: { color: '#fff', fontFamily: fonts.semibold, fontSize: 13 },
  declineText: { color: colors.danger, fontFamily: fonts.semibold, fontSize: 13 },
  disabled: { opacity: 0.45 },
});
