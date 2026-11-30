import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchSharedLeads } from '../src/api';
import EmptyState from '../src/components/EmptyState';
import ErrorBlock from '../src/components/ErrorBlock';
import ScreenHeader from '../src/components/ScreenHeader';
import { SkeletonProviderList } from '../src/components/Skeleton';
import { Icon } from '../src/lib/icons';
import { useLabels } from '../src/lib/labels';
import { colors, fonts, radius } from '../src/lib/theme';
import { useAppStore } from '../src/store/appStore';

/**
 * Shared admin leads for providers. Counterparty phones are never returned by
 * the API under contact privacy — open the customer profile / provider inbox
 * instead of dialing.
 */
export default function SharedLeadsScreen() {
  const router = useRouter();
  const labels = useLabels();
  const activeSession = useAppStore((s) => s.activeSession);

  const query = useQuery({
    queryKey: ['shared-leads'],
    queryFn: () => fetchSharedLeads(),
    enabled: activeSession === 'provider',
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="Shared requests" onBack={() => router.back()} />
      {activeSession !== 'provider' ? (
        <View style={styles.pad}>
          <EmptyState
            icon="ph-tray"
            circle={colors.goldSoft}
            iconColor={colors.goldText}
            title="Provider login required"
            text="Switch to your provider account to see shared customer requests."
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
      ) : (query.data?.leads.length ?? 0) === 0 ? (
        <View style={styles.pad}>
          <EmptyState
            icon="ph-tray"
            circle={colors.goldSoft}
            iconColor={colors.goldText}
            title="No shared requests"
            text="When admin shares a request with you, it appears here. Open the client profile to continue in Serrale."
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {query.data!.leads.map((lead) => (
            <View key={lead.share_id} style={styles.card}>
              <Pressable
                onPress={() =>
                  lead.customer_id
                    ? router.push({ pathname: '/customer/[id]', params: { id: lead.customer_id } })
                    : undefined
                }
              >
                <Text style={styles.title}>{lead.display_name || 'Client request'}</Text>
                <Text style={styles.meta}>
                  {[lead.service_need || lead.service_category, lead.location].filter(Boolean).join(' · ')}
                </Text>
              </Pressable>
              <View style={styles.actions}>
                {lead.customer_id ? (
                  <Pressable
                    style={styles.primary}
                    onPress={() =>
                      router.push({ pathname: '/customer/[id]', params: { id: lead.customer_id! } })
                    }
                  >
                    <Icon name="ph-user" size={16} color="#fff" weight="fill" />
                    <Text style={styles.actionText}>View client</Text>
                  </Pressable>
                ) : null}
                <Pressable style={styles.secondary} onPress={() => router.push('/provider/inbox')}>
                  <Icon name="ph-tray" size={16} color={colors.green800} weight="fill" />
                  <Text style={styles.secondaryText}>{labels.common.requestContact}</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 20 },
  list: { padding: 16, gap: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  title: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 8 },
  primary: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.green800,
    borderRadius: radius.md,
    paddingVertical: 10,
  },
  secondary: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    borderRadius: radius.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionText: { color: '#fff', fontFamily: fonts.semibold, fontSize: 13 },
  secondaryText: { color: colors.green800, fontFamily: fonts.semibold, fontSize: 13 },
});
