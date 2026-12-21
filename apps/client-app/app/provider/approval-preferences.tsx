import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as api from '../../src/api';
import type { ApprovalMode, ApprovalPreferences } from '../../src/api/serrale/approval-preferences';
import { DEFAULT_APPROVAL_PREFERENCES } from '../../src/api/serrale/approval-preferences';
import EmptyState from '../../src/components/EmptyState';
import ErrorBlock from '../../src/components/ErrorBlock';
import ScreenHeader from '../../src/components/ScreenHeader';
import TelegramLinkCard from '../../src/components/TelegramLinkCard';
import { ENABLE_CONTACT_APPROVAL_PREFS, ENABLE_TELEGRAM_LINK } from '../../src/lib/feature-flags';
import { fill, useLabels } from '../../src/lib/labels';
import { colors, fonts, radius } from '../../src/lib/theme';
import { useAppStore } from '../../src/store/appStore';

const MODES: ApprovalMode[] = ['request_first', 'auto_approve_verified', 'paused'];
const CAP_OPTIONS = [5, 10, 20, 40];

function ModeHelp(mode: ApprovalMode, t: ReturnType<typeof useLabels>['contactApproval']): string {
  if (mode === 'auto_approve_verified') return t.modeAutoApproveHelp;
  if (mode === 'paused') return t.modePausedHelp;
  return t.modeRequestFirstHelp;
}

function ModeLabel(mode: ApprovalMode, t: ReturnType<typeof useLabels>['contactApproval']): string {
  if (mode === 'auto_approve_verified') return t.modeAutoApprove;
  if (mode === 'paused') return t.modePaused;
  return t.modeRequestFirst;
}

export default function ApprovalPreferencesScreen() {
  const router = useRouter();
  const labels = useLabels();
  const t = labels.contactApproval;
  const showToast = useAppStore((s) => s.showToast);
  const activeSession = useAppStore((s) => s.activeSession);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<ApprovalPreferences | null>(null);

  const query = useQuery({
    queryKey: ['approval-preferences'],
    queryFn: () => api.fetchApprovalPreferences(),
    enabled: ENABLE_CONTACT_APPROVAL_PREFS && activeSession === 'provider',
  });

  useEffect(() => {
    if (query.data) setDraft(query.data);
  }, [query.data]);

  const save = useMutation({
    mutationFn: (next: ApprovalPreferences) =>
      api.updateApprovalPreferences({
        approval_mode: next.approval_mode,
        channels: next.channels,
        quiet_hours: next.quiet_hours,
        daily_alert_cap: next.daily_alert_cap,
      }),
    onSuccess: async (data) => {
      setDraft(data);
      showToast(t.prefsSaved, 'ph-check-circle');
      await qc.invalidateQueries({ queryKey: ['approval-preferences'] });
    },
    onError: () => {
      showToast(t.prefsSaveFailed, 'ph-warning-circle');
    },
  });

  if (!ENABLE_CONTACT_APPROVAL_PREFS) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScreenHeader title={t.preferencesTitle} onBack={() => router.back()} />
        <View style={styles.pad}>
          <EmptyState
            icon="ph-sliders-horizontal"
            circle={colors.soft}
            iconColor={colors.green800}
            title={t.prefsUnavailable}
            text={t.featureComingSoon}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (activeSession !== 'provider') {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScreenHeader title={t.preferencesTitle} onBack={() => router.back()} />
        <View style={styles.pad}>
          <EmptyState
            icon="ph-tray"
            circle={colors.goldSoft}
            iconColor={colors.goldText}
            title={t.inboxLoginTitle}
            text={t.inboxLoginText}
          />
        </View>
      </SafeAreaView>
    );
  }

  const prefs = draft ?? query.data ?? DEFAULT_APPROVAL_PREFERENCES;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader title={t.preferencesTitle} onBack={() => router.back()} />
      {query.isError ? (
        <View style={styles.pad}>
          <ErrorBlock error={query.error} onRetry={() => query.refetch()} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {ENABLE_TELEGRAM_LINK ? <TelegramLinkCard /> : null}

          <Text style={styles.section}>{t.approvalMode}</Text>
          {MODES.map((mode) => {
            const selected = prefs.approval_mode === mode;
            return (
              <Pressable
                key={mode}
                style={[styles.modeCard, selected && styles.modeCardSelected]}
                onPress={() => setDraft({ ...prefs, approval_mode: mode })}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.modeTitle, selected && styles.modeTitleSelected]}>
                  {ModeLabel(mode, t)}
                </Text>
                <Text style={styles.modeHelp}>{ModeHelp(mode, t)}</Text>
              </Pressable>
            );
          })}

          <Text style={styles.section}>{t.channelsTitle}</Text>
          {(
            [
              ['telegram', t.channelTelegram],
              ['push', t.channelPush],
              ['sms', t.channelSms],
            ] as const
          ).map(([key, label]) => {
            const on = prefs.channels[key];
            return (
              <Pressable
                key={key}
                style={styles.channelRow}
                onPress={() =>
                  setDraft({
                    ...prefs,
                    channels: { ...prefs.channels, [key]: !on },
                  })
                }
                accessibilityRole="switch"
                accessibilityState={{ checked: on }}
              >
                <Text style={styles.channelLabel}>{label}</Text>
                <Text style={styles.channelValue}>{on ? labels.settings.on : labels.settings.off}</Text>
              </Pressable>
            );
          })}

          <Text style={styles.section}>{t.quietHours}</Text>
          <Text style={styles.help}>{t.quietHoursHelp}</Text>
          <Pressable
            style={styles.channelRow}
            onPress={() =>
              setDraft({
                ...prefs,
                quiet_hours: {
                  enabled: !(prefs.quiet_hours?.enabled ?? false),
                  start: prefs.quiet_hours?.start ?? '22:00',
                  end: prefs.quiet_hours?.end ?? '07:00',
                },
              })
            }
            accessibilityRole="switch"
            accessibilityState={{ checked: !!prefs.quiet_hours?.enabled }}
          >
            <Text style={styles.channelLabel}>
              {prefs.quiet_hours?.enabled ? t.quietHoursOn : t.quietHoursOff}
            </Text>
            <Text style={styles.channelValue}>
              {prefs.quiet_hours?.start ?? '22:00'} – {prefs.quiet_hours?.end ?? '07:00'}
            </Text>
          </Pressable>

          <Text style={styles.section}>{t.dailyCap}</Text>
          <Text style={styles.help}>{fill(t.dailyCapHelp, { cap: String(prefs.daily_alert_cap) })}</Text>
          <View style={styles.capRow}>
            {CAP_OPTIONS.map((cap) => {
              const selected = prefs.daily_alert_cap === cap;
              return (
                <Pressable
                  key={cap}
                  style={[styles.capChip, selected && styles.capChipSelected]}
                  onPress={() => setDraft({ ...prefs, daily_alert_cap: cap })}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.capText, selected && styles.capTextSelected]}>{cap}</Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            style={[styles.save, save.isPending && styles.disabled]}
            disabled={save.isPending}
            onPress={() => save.mutate(prefs)}
            accessibilityRole="button"
            accessibilityLabel={t.prefsSaved}
          >
            <Text style={styles.saveText}>{labels.common.save}</Text>
          </Pressable>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 20 },
  body: { padding: 16, gap: 10, paddingBottom: 40 },
  section: {
    marginTop: 12,
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.text,
  },
  help: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginBottom: 4 },
  modeCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 4,
  },
  modeCardSelected: { borderColor: colors.green800, backgroundColor: colors.soft },
  modeTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  modeTitleSelected: { color: colors.green800 },
  modeHelp: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, lineHeight: 17 },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  channelLabel: { fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  channelValue: { fontFamily: fonts.semibold, fontSize: 13, color: colors.green800 },
  capRow: { flexDirection: 'row', gap: 8 },
  capChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  capChipSelected: { borderColor: colors.green800, backgroundColor: colors.soft },
  capText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.muted },
  capTextSelected: { color: colors.green800 },
  save: {
    marginTop: 16,
    backgroundColor: colors.green800,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveText: { color: '#fff', fontFamily: fonts.bold, fontSize: 15 },
  disabled: { opacity: 0.6 },
});
