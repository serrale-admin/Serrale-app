import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  acceptContactRequest,
  declineContactRequest,
  fetchProviderContactInbox,
} from '../../src/api';
import EmptyState from '../../src/components/EmptyState';
import ErrorBlock from '../../src/components/ErrorBlock';
import ScreenHeader from '../../src/components/ScreenHeader';
import { SkeletonProviderList } from '../../src/components/Skeleton';
import { Icon } from '../../src/lib/icons';
import { useLabels } from '../../src/lib/labels';
import { colors, fonts, radius } from '../../src/lib/theme';
import { useAppStore } from '../../src/store/appStore';

export default function ProviderContactInboxScreen() {
  const router = useRouter();
  const labels = useLabels();
  const showToast = useAppStore((s) => s.showToast);
  const activeSession = useAppStore((s) => s.activeSession);
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['provider-contact-inbox'],
    queryFn: () => fetchProviderContactInbox(),
    enabled: activeSession === 'provider',
  });

  const accept = useMutation({
    mutationFn: (id: string) => acceptContactRequest(id),
    onSuccess: async () => {
      showToast('Request accepted', 'ph-check-circle');
      await qc.invalidateQueries({ queryKey: ['provider-contact-inbox'] });
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Could not accept', 'ph-warning-circle');
    },
  });

  const decline = useMutation({
    mutationFn: (id: string) => declineContactRequest(id),
    onSuccess: async () => {
      showToast('Request declined', 'ph-check-circle');
      await qc.invalidateQueries({ queryKey: ['provider-contact-inbox'] });
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Could not decline', 'ph-warning-circle');
    },
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="Contact inbox" onBack={() => router.back()} />
      {activeSession !== 'provider' ? (
        <View style={styles.pad}>
          <EmptyState
            icon="ph-tray"
            circle={colors.goldSoft}
            iconColor={colors.goldText}
            title="Provider login required"
            text="Log in as a provider to see private contact requests."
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
      ) : (query.data?.requests.length ?? 0) === 0 ? (
        <View style={styles.pad}>
          <EmptyState
            icon="ph-chat-circle-dots"
            circle={colors.soft}
            iconColor={colors.green800}
            title="No pending requests"
            text="When customers request contact, they appear here for accept or decline."
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {query.data!.requests.map((req) => (
            <View key={req.id} style={styles.card}>
              <Text style={styles.title}>{req.customer_display_name || labels.common.requestContact}</Text>
              <Text style={styles.meta}>
                {[req.service, req.general_area, req.preferred_time].filter(Boolean).join(' · ')}
              </Text>
              <View style={styles.actions}>
                <Pressable
                  style={styles.accept}
                  disabled={accept.isPending || decline.isPending}
                  onPress={() => accept.mutate(req.id)}
                >
                  <Icon name="ph-check" size={16} color="#fff" weight="bold" />
                  <Text style={styles.actionText}>Accept</Text>
                </Pressable>
                <Pressable
                  style={styles.decline}
                  disabled={accept.isPending || decline.isPending}
                  onPress={() => decline.mutate(req.id)}
                >
                  <Icon name="ph-x" size={16} color={colors.danger} weight="bold" />
                  <Text style={styles.declineText}>Decline</Text>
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
    gap: 10,
  },
  title: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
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
});
