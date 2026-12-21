import { StyleSheet, Text, View } from 'react-native';
import type { ContactTimelineEvent, TimelineEventType } from '../lib/contact-request-status';
import { useLabels } from '../lib/labels';
import { colors, fonts, radius } from '../lib/theme';
import { useAppStore } from '../store/appStore';

interface Props {
  events: ContactTimelineEvent[];
  countdownLabel?: string;
}

function labelForType(
  type: TimelineEventType,
  t: ReturnType<typeof useLabels>['contactApproval'],
): string {
  switch (type) {
    case 'sent':
      return t.timelineSent;
    case 'provider_notified':
      return t.timelineNotified;
    case 'reminded':
      return t.timelineReminded;
    case 'accepted':
      return t.timelineAccepted;
    case 'declined':
      return t.timelineDeclined;
    case 'counter_proposed':
      return t.timelineCounter;
    case 'expired':
      return t.timelineExpired;
    default:
      return type;
  }
}

function formatWhen(iso: string, lang: 'en' | 'am'): string {
  try {
    return new Date(iso).toLocaleString(lang === 'am' ? 'am-ET' : 'en-ET', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/** Vertical status timeline for a customer contact request (EN/AM). */
export default function ContactStatusTimeline({ events, countdownLabel }: Props) {
  const labels = useLabels();
  const t = labels.contactApproval;
  const lang = useAppStore((s) => s.lang);

  if (!events.length) return null;

  return (
    <View style={styles.wrap} accessibilityRole="summary">
      <Text style={styles.title}>{t.timelineTitle}</Text>
      {countdownLabel ? <Text style={styles.countdown}>{countdownLabel}</Text> : null}
      <View style={styles.list}>
        {events.map((ev, index) => {
          const last = index === events.length - 1;
          return (
            <View key={`${ev.type}-${ev.at}-${index}`} style={styles.row}>
              <View style={styles.rail}>
                <View style={[styles.dot, last && styles.dotActive]} />
                {!last ? <View style={styles.line} /> : null}
              </View>
              <View style={styles.body}>
                <Text style={[styles.eventLabel, last && styles.eventLabelActive]}>
                  {labelForType(ev.type, t)}
                </Text>
                <Text style={styles.when}>{formatWhen(ev.at, lang)}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  title: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  countdown: { fontFamily: fonts.medium, fontSize: 12, color: colors.goldText },
  list: { gap: 0, marginTop: 4 },
  row: { flexDirection: 'row', gap: 10, minHeight: 44 },
  rail: { width: 14, alignItems: 'center' },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.border,
    marginTop: 4,
  },
  dotActive: { backgroundColor: colors.green800 },
  line: {
    flex: 1,
    width: 2,
    backgroundColor: colors.border,
    marginTop: 2,
    marginBottom: 2,
  },
  body: { flex: 1, paddingBottom: 12 },
  eventLabel: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  eventLabelActive: { color: colors.text, fontFamily: fonts.semibold },
  when: { marginTop: 2, fontFamily: fonts.regular, fontSize: 12, color: colors.faint },
});
