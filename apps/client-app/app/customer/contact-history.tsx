import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchContactActivity, fetchCustomerContactRequestDetail } from '../../src/api';
import ContactStatusTimeline from '../../src/components/ContactStatusTimeline';
import EmptyState from '../../src/components/EmptyState';
import ErrorBlock from '../../src/components/ErrorBlock';
import ScreenHeader from '../../src/components/ScreenHeader';
import { SkeletonProviderList } from '../../src/components/Skeleton';
import {
  buildContactTimeline,
  formatCountdown,
  msUntilExpiry,
} from '../../src/lib/contact-request-status';
import { ENABLE_CONTACT_TIMELINE } from '../../src/lib/feature-flags';
import { fill, useLabels } from '../../src/lib/labels';
import { colors, fonts, radius } from '../../src/lib/theme';
import { useAppStore } from '../../src/store/appStore';

export default function CustomerContactHistoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ requestId?: string }>();
  const requestId = typeof params.requestId === 'string' ? params.requestId : '';
  const labels = useLabels();
  const t = labels.contactApproval;
  const loggedIn = useAppStore((s) => s.loggedIn);
  const activeSession = useAppStore((s) => s.activeSession);
  const lang = useAppStore((s) => s.lang);
  const showToast = useAppStore((s) => s.showToast);

  const listQuery = useQuery({
    queryKey: ['customer-contact-activity'],
    queryFn: () => fetchContactActivity(),
    enabled: loggedIn && activeSession === 'customer' && !requestId,
  });

  const detailQuery = useQuery({
    queryKey: ['customer-contact-detail', requestId],
    queryFn: () => fetchCustomerContactRequestDetail(requestId),
    enabled: loggedIn && activeSession === 'customer' && !!requestId && ENABLE_CONTACT_TIMELINE,
  });

  const openTel = async (phone: string) => {
    try {
      await Linking.openURL(`tel:${phone}`);
    } catch {
      showToast(labels.errors.unknownMessage, 'ph-warning-circle');
    }
  };

  const openWa = async (phone: string) => {
    const digits = phone.replace(/\D/g, '');
    try {
      await Linking.openURL(`https://wa.me/${digits}`);
    } catch {
      showToast(labels.errors.unknownMessage, 'ph-warning-circle');
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title={t.historyTitle} onBack={() => router.back()} />
      {!loggedIn || activeSession !== 'customer' ? (
        <View style={styles.pad}>
          <EmptyState
            icon="ph-user"
            circle={colors.goldSoft}
            iconColor={colors.goldText}
            title={t.historyLoginTitle}
            text={t.historyLoginText}
          />
          <Pressable style={styles.login} onPress={() => router.push('/auth/chooser')}>
            <Text style={styles.loginText}>{labels.errors.signIn}</Text>
          </Pressable>
        </View>
      ) : requestId && ENABLE_CONTACT_TIMELINE ? (
        detailQuery.isLoading ? (
          <View style={styles.pad}>
            <SkeletonProviderList count={2} />
          </View>
        ) : detailQuery.isError ? (
          <View style={styles.pad}>
            <ErrorBlock error={detailQuery.error} onRetry={() => detailQuery.refetch()} />
          </View>
        ) : detailQuery.data ? (
          <ScrollView contentContainerStyle={styles.list}>
            <View style={styles.card}>
              <Text style={styles.title}>
                {detailQuery.data.request.provider_name || t.historyTitle}
              </Text>
              <Text style={styles.meta}>
                {[
                  detailQuery.data.request.service,
                  detailQuery.data.request.general_area,
                  detailQuery.data.request.preferred_time,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
            <ContactStatusTimeline
              events={
                detailQuery.data.timeline?.length
                  ? detailQuery.data.timeline
                  : buildContactTimeline({
                      status: detailQuery.data.request.status,
                      createdAt: detailQuery.data.request.created_at,
                      updatedAt: detailQuery.data.request.updated_at,
                      expiresAt: detailQuery.data.request.expires_at,
                    })
              }
              countdownLabel={formatCountdown(
                msUntilExpiry(detailQuery.data.request.expires_at),
                lang,
              )}
            />
            <RevealCard
              reveal={detailQuery.data.reveal}
              t={t}
              lang={lang}
              onCall={openTel}
              onWhatsapp={openWa}
            />
          </ScrollView>
        ) : null
      ) : listQuery.isLoading ? (
        <View style={styles.pad}>
          <SkeletonProviderList count={3} />
        </View>
      ) : listQuery.isError ? (
        <View style={styles.pad}>
          <ErrorBlock error={listQuery.error} onRetry={() => listQuery.refetch()} />
        </View>
      ) : (listQuery.data?.items.length ?? 0) === 0 ? (
        <View style={styles.pad}>
          <EmptyState
            icon="ph-clock"
            circle={colors.soft}
            iconColor={colors.green800}
            title={t.historyEmptyTitle}
            text={t.historyEmptyText}
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {listQuery.data!.items.map((item) => {
            const rid = item.request_id || item.id;
            return (
              <Pressable
                key={item.id}
                style={styles.card}
                onPress={() => {
                  if (ENABLE_CONTACT_TIMELINE) {
                    router.push({
                      pathname: '/customer/contact-history',
                      params: { requestId: rid },
                    });
                  }
                }}
                accessibilityRole="button"
              >
                <Text style={styles.title}>{item.provider?.full_name || t.historyTitle}</Text>
                <Text style={styles.meta}>
                  {(item.status || item.event_type).replace(/_/g, ' ')} ·{' '}
                  {new Date(item.created_at).toLocaleString()}
                </Text>
                {item.expires_at ? (
                  <Text style={styles.countdown}>
                    {formatCountdown(msUntilExpiry(item.expires_at), lang)}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function RevealCard({
  reveal,
  t,
  lang,
  onCall,
  onWhatsapp,
}: {
  reveal: { available: boolean; expires_at?: string | null; phone?: string | null; whatsapp?: string | null; reason?: string | null; revoked?: boolean } | null | undefined;
  t: ReturnType<typeof useLabels>['contactApproval'];
  lang: 'en' | 'am';
  onCall(phone: string): void;
  onWhatsapp(phone: string): void;
}) {
  if (!reveal) {
    return (
      <View style={styles.revealCard}>
        <Text style={styles.revealTitle}>{t.revealTitle}</Text>
        <Text style={styles.revealBody}>{t.revealUnavailable}</Text>
      </View>
    );
  }
  if (reveal.revoked) {
    return (
      <View style={styles.revealCard}>
        <Text style={styles.revealTitle}>{t.revealTitle}</Text>
        <Text style={styles.revealBody}>{t.revealRevoked}</Text>
      </View>
    );
  }
  if (!reveal.available) {
    return (
      <View style={styles.revealCard}>
        <Text style={styles.revealTitle}>{t.revealTitle}</Text>
        <Text style={styles.revealBody}>{t.revealUnavailable}</Text>
      </View>
    );
  }

  const until = reveal.expires_at
    ? new Date(reveal.expires_at).toLocaleString(lang === 'am' ? 'am-ET' : 'en-ET')
    : '';

  return (
    <View style={styles.revealCard}>
      <Text style={styles.revealTitle}>{t.revealTitle}</Text>
      <Text style={styles.revealBody}>{t.revealReady}</Text>
      {until ? <Text style={styles.countdown}>{fill(t.revealExpires, { when: until })}</Text> : null}
      <View style={styles.revealActions}>
        {reveal.phone ? (
          <Pressable style={styles.revealPrimary} onPress={() => onCall(reveal.phone!)}>
            <Text style={styles.revealPrimaryText}>{t.revealCall}</Text>
          </Pressable>
        ) : null}
        {reveal.whatsapp ? (
          <Pressable style={styles.revealSecondary} onPress={() => onWhatsapp(reveal.whatsapp!)}>
            <Text style={styles.revealSecondaryText}>{t.revealWhatsapp}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 20 },
  list: { padding: 16, gap: 10 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  meta: { marginTop: 4, fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  countdown: { marginTop: 4, fontFamily: fonts.medium, fontSize: 12, color: colors.goldText },
  login: {
    marginTop: 16,
    marginHorizontal: 20,
    backgroundColor: colors.green800,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  loginText: { color: '#fff', fontFamily: fonts.bold },
  revealCard: {
    backgroundColor: colors.soft,
    borderRadius: radius.lg,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  revealTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  revealBody: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, lineHeight: 18 },
  revealActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  revealPrimary: {
    flex: 1,
    backgroundColor: colors.green800,
    borderRadius: radius.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  revealPrimaryText: { color: '#fff', fontFamily: fonts.semibold, fontSize: 13 },
  revealSecondary: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  revealSecondaryText: { color: colors.green800, fontFamily: fonts.semibold, fontSize: 13 },
});
