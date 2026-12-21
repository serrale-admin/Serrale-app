/**
 * Contact-request status machine helpers for provider inbox + customer timeline.
 * Pure functions — no I/O — so unit tests cover guards without mocking HTTP.
 */

export type ContactRequestStatus =
  | 'pending'
  | 'sent'
  | 'provider_notified'
  | 'reminded'
  | 'accepted'
  | 'declined'
  | 'counter_proposed'
  | 'expired'
  | 'cancelled'
  | 'blocked';

export type ContactActionBlockReason =
  | 'expired'
  | 'paused'
  | 'blocked'
  | 'already_acted'
  | null;

export type TimelineEventType =
  | 'sent'
  | 'provider_notified'
  | 'reminded'
  | 'accepted'
  | 'declined'
  | 'counter_proposed'
  | 'expired';

export interface ContactTimelineEvent {
  type: TimelineEventType;
  at: string;
}

/** Terminal statuses — Accept/Decline must be disabled. */
export const TERMINAL_CONTACT_STATUSES: ReadonlySet<string> = new Set([
  'accepted',
  'declined',
  'counter_proposed',
  'expired',
  'cancelled',
  'blocked',
]);

export function normalizeContactStatus(raw: string | null | undefined): ContactRequestStatus {
  const value = (raw ?? 'pending').trim().toLowerCase();
  switch (value) {
    case 'sent':
    case 'provider_notified':
    case 'reminded':
    case 'accepted':
    case 'declined':
    case 'counter_proposed':
    case 'expired':
    case 'cancelled':
    case 'blocked':
    case 'pending':
      return value;
    default:
      return 'pending';
  }
}

export function isContactRequestExpired(
  status: string,
  expiresAt: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (normalizeContactStatus(status) === 'expired') return true;
  if (!expiresAt) return false;
  const ts = Date.parse(expiresAt);
  if (Number.isNaN(ts)) return false;
  return ts <= nowMs;
}

/**
 * Whether Accept/Decline controls should be interactive.
 * Returns a reason when disabled, or null when actions are allowed.
 */
export function contactActionBlockReason(input: {
  status: string;
  expiresAt?: string | null;
  providerPaused?: boolean;
  pairBlocked?: boolean;
  alreadyActed?: boolean;
  actionBlockedReason?: ContactActionBlockReason;
  nowMs?: number;
}): ContactActionBlockReason {
  if (input.actionBlockedReason) return input.actionBlockedReason;
  if (input.alreadyActed) return 'already_acted';
  if (input.pairBlocked) return 'blocked';
  if (input.providerPaused) return 'paused';
  if (isContactRequestExpired(input.status, input.expiresAt, input.nowMs)) return 'expired';

  const status = normalizeContactStatus(input.status);
  if (TERMINAL_CONTACT_STATUSES.has(status) && status !== 'pending') {
    // pending is actionable; sent/provider_notified/reminded also remain actionable
    if (status === 'sent' || status === 'provider_notified' || status === 'reminded') {
      return null;
    }
    return 'already_acted';
  }
  return null;
}

export function canActOnContactRequest(
  input: Parameters<typeof contactActionBlockReason>[0],
): boolean {
  return contactActionBlockReason(input) == null;
}

/** Countdown helpers for expiry UI. */
export function msUntilExpiry(
  expiresAt: string | null | undefined,
  nowMs: number = Date.now(),
): number | null {
  if (!expiresAt) return null;
  const ts = Date.parse(expiresAt);
  if (Number.isNaN(ts)) return null;
  return Math.max(0, ts - nowMs);
}

export function formatCountdown(
  ms: number | null,
  lang: 'en' | 'am',
): string {
  if (ms == null) return '';
  if (ms <= 0) return lang === 'am' ? 'ጊዜው አልፏል' : 'Expired';
  const totalMinutes = Math.floor(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (lang === 'am') {
    if (hours <= 0) return `${minutes} ደቂቃ ቀርቷል`;
    if (minutes <= 0) return `${hours} ሰዓት ቀርቷል`;
    return `${hours} ሰዓት ${minutes} ደቂቃ ቀርቷል`;
  }
  if (hours <= 0) return `${minutes}m left`;
  if (minutes <= 0) return `${hours}h left`;
  return `${hours}h ${minutes}m left`;
}

/**
 * Build a display timeline from explicit events, or synthesize from status + timestamps
 * when the backend only returns the current status (graceful fallback).
 */
export function buildContactTimeline(input: {
  status: string;
  createdAt: string;
  updatedAt?: string | null;
  expiresAt?: string | null;
  events?: ContactTimelineEvent[] | null;
  nowMs?: number;
}): ContactTimelineEvent[] {
  if (input.events && input.events.length > 0) {
    return [...input.events].sort(
      (a, b) => Date.parse(a.at) - Date.parse(b.at),
    );
  }

  const status = normalizeContactStatus(input.status);
  const created = input.createdAt;
  const updated = input.updatedAt || created;
  const events: ContactTimelineEvent[] = [{ type: 'sent', at: created }];

  if (
    status === 'provider_notified' ||
    status === 'reminded' ||
    status === 'accepted' ||
    status === 'declined' ||
    status === 'counter_proposed' ||
    status === 'expired'
  ) {
    events.push({ type: 'provider_notified', at: created });
  }
  if (status === 'reminded') {
    events.push({ type: 'reminded', at: updated });
  }
  if (status === 'accepted') {
    events.push({ type: 'accepted', at: updated });
  } else if (status === 'declined') {
    events.push({ type: 'declined', at: updated });
  } else if (status === 'counter_proposed') {
    events.push({ type: 'counter_proposed', at: updated });
  } else if (status === 'expired' || isContactRequestExpired(status, input.expiresAt, input.nowMs)) {
    events.push({ type: 'expired', at: input.expiresAt || updated });
  }

  // Deduplicate consecutive identical types
  return events.filter((ev, i, arr) => i === 0 || ev.type !== arr[i - 1].type);
}

/** Phone / WhatsApp digits must never appear in push/Telegram notification bodies. */
const PHONE_LIKE =
  /(?:\+?\d[\d\s().-]{7,}\d)|(?:09\d{8})|(?:\+2519\d{8})/;

export function notificationBodyContainsPhone(body: string | null | undefined): boolean {
  if (!body) return false;
  // Avoid RegExp.test() with /g (lastIndex leaks across calls).
  return PHONE_LIKE.exec(body) != null;
}

/** Assert a notification payload is safe to show (no phone numbers). */
export function assertNoPhoneInNotification(input: {
  title?: string | null;
  body?: string | null;
  data?: Record<string, unknown> | null;
}): { ok: true } | { ok: false; field: string } {
  if (notificationBodyContainsPhone(input.title)) return { ok: false, field: 'title' };
  if (notificationBodyContainsPhone(input.body)) return { ok: false, field: 'body' };
  if (input.data) {
    for (const [key, value] of Object.entries(input.data)) {
      if (typeof value === 'string' && notificationBodyContainsPhone(value)) {
        return { ok: false, field: `data.${key}` };
      }
      // Explicitly forbid phone-shaped keys in push data.
      if (/phone|whatsapp|msisdn|tel/i.test(key)) {
        return { ok: false, field: `data.${key}` };
      }
    }
  }
  return { ok: true };
}
