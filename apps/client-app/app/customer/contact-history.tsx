import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchContactActivity } from '../../src/api';
import EmptyState from '../../src/components/EmptyState';
import ErrorBlock from '../../src/components/ErrorBlock';
import ScreenHeader from '../../src/components/ScreenHeader';
import { SkeletonProviderList } from '../../src/components/Skeleton';
import { colors, fonts, radius } from '../../src/lib/theme';
import { useAppStore } from '../../src/store/appStore';

export default function CustomerContactHistoryScreen() {
  const router = useRouter();
  const loggedIn = useAppStore((s) => s.loggedIn);
  const activeSession = useAppStore((s) => s.activeSession);

  const query = useQuery({
    queryKey: ['customer-contact-activity'],
    queryFn: () => fetchContactActivity(),
    enabled: loggedIn && activeSession === 'customer',
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title="Contact history" onBack={() => router.back()} />
      {!loggedIn || activeSession !== 'customer' ? (
        <View style={styles.pad}>
          <EmptyState
            icon="ph-user"
            circle={colors.goldSoft}
            iconColor={colors.goldText}
            title="Sign in required"
            text="Log in with your customer phone to see private contact history."
          />
          <Pressable style={styles.login} onPress={() => router.push('/auth/chooser')}>
            <Text style={styles.loginText}>Sign in</Text>
          </Pressable>
        </View>
      ) : query.isLoading ? (
        <View style={styles.pad}>
          <SkeletonProviderList count={3} />
        </View>
      ) : query.isError ? (
        <View style={styles.pad}>
          <ErrorBlock error={query.error} onRetry={() => query.refetch()} />
        </View>
      ) : (query.data?.items.length ?? 0) === 0 ? (
        <View style={styles.pad}>
          <EmptyState
            icon="ph-clock"
            circle={colors.soft}
            iconColor={colors.green800}
            title="No contact activity yet"
            text="When you request contact with a provider, updates appear here."
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {query.data!.items.map((item) => (
            <View key={item.id} style={styles.card}>
              <Text style={styles.title}>{item.provider?.full_name || 'Provider'}</Text>
              <Text style={styles.meta}>
                {item.event_type.replace(/_/g, ' ')} · {new Date(item.created_at).toLocaleString()}
              </Text>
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
  login: {
    marginTop: 16,
    marginHorizontal: 20,
    backgroundColor: colors.green800,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  loginText: { color: '#fff', fontFamily: fonts.bold },
});
