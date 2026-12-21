import { DIRECTORY } from '../../lib/env';
import { ENABLE_CONTACT_APPROVAL_PREFS } from '../../lib/feature-flags';
import { HttpError, http } from '../../lib/http';
import { providerSession } from '../../lib/provider-session';

export type ApprovalMode = 'request_first' | 'auto_approve_verified' | 'paused';

export interface ApprovalChannels {
  telegram: boolean;
  push: boolean;
  sms: boolean;
}

export interface QuietHours {
  enabled: boolean;
  /** Local wall-clock "HH:mm" (24h). */
  start: string;
  end: string;
}

export interface ApprovalPreferences {
  approval_mode: ApprovalMode;
  channels: ApprovalChannels;
  quiet_hours: QuietHours | null;
  daily_alert_cap: number;
}

export type ApprovalPreferencesPatch = Partial<{
  approval_mode: ApprovalMode;
  channels: Partial<ApprovalChannels>;
  quiet_hours: QuietHours | null;
  daily_alert_cap: number;
}>;

export const DEFAULT_APPROVAL_PREFERENCES: ApprovalPreferences = {
  approval_mode: 'request_first',
  channels: { telegram: true, push: true, sms: false },
  quiet_hours: { enabled: false, start: '22:00', end: '07:00' },
  daily_alert_cap: 20,
};

async function providerToken(): Promise<string> {
  const record = await providerSession.read();
  if (!record?.sessionToken) {
    return Promise.reject(new Error('Provider session not found. Log in again.'));
  }
  return record.sessionToken;
}

function normalizePreferences(raw: Partial<ApprovalPreferences> | null | undefined): ApprovalPreferences {
  const base = DEFAULT_APPROVAL_PREFERENCES;
  const mode = raw?.approval_mode;
  const approval_mode: ApprovalMode =
    mode === 'auto_approve_verified' || mode === 'paused' || mode === 'request_first'
      ? mode
      : base.approval_mode;
  return {
    approval_mode,
    channels: {
      telegram: raw?.channels?.telegram ?? base.channels.telegram,
      push: raw?.channels?.push ?? base.channels.push,
      sms: raw?.channels?.sms ?? base.channels.sms,
    },
    quiet_hours: raw?.quiet_hours
      ? {
          enabled: !!raw.quiet_hours.enabled,
          start: raw.quiet_hours.start || base.quiet_hours!.start,
          end: raw.quiet_hours.end || base.quiet_hours!.end,
        }
      : base.quiet_hours,
    daily_alert_cap:
      typeof raw?.daily_alert_cap === 'number' && raw.daily_alert_cap > 0
        ? Math.min(100, Math.floor(raw.daily_alert_cap))
        : base.daily_alert_cap,
  };
}

/**
 * GET /providers/me/approval-preferences.
 * When the feature flag is off or the endpoint is not yet enabled (404/501),
 * returns safe defaults without throwing.
 */
export async function fetchApprovalPreferences(): Promise<ApprovalPreferences> {
  if (!ENABLE_CONTACT_APPROVAL_PREFS) {
    return { ...DEFAULT_APPROVAL_PREFERENCES, channels: { ...DEFAULT_APPROVAL_PREFERENCES.channels } };
  }
  try {
    const token = await providerToken();
    const data = await http<ApprovalPreferences | { preferences: ApprovalPreferences }>(
      `${DIRECTORY}/providers/me/approval-preferences`,
      { token },
    );
    const raw = data && 'preferences' in data ? data.preferences : data;
    return normalizePreferences(raw as ApprovalPreferences);
  } catch (err) {
    if (err instanceof HttpError && (err.status === 404 || err.status === 501)) {
      return { ...DEFAULT_APPROVAL_PREFERENCES, channels: { ...DEFAULT_APPROVAL_PREFERENCES.channels } };
    }
    throw err;
  }
}

export async function updateApprovalPreferences(
  patch: ApprovalPreferencesPatch,
): Promise<ApprovalPreferences> {
  if (!ENABLE_CONTACT_APPROVAL_PREFS) {
    return normalizePreferences({
      ...DEFAULT_APPROVAL_PREFERENCES,
      ...patch,
      channels: { ...DEFAULT_APPROVAL_PREFERENCES.channels, ...(patch.channels || {}) },
    });
  }
  const token = await providerToken();
  try {
    const data = await http<ApprovalPreferences | { preferences: ApprovalPreferences }>(
      `${DIRECTORY}/providers/me/approval-preferences`,
      { method: 'PATCH', token, body: patch },
    );
    const raw = data && 'preferences' in data ? data.preferences : data;
    return normalizePreferences(raw as ApprovalPreferences);
  } catch (err) {
    if (err instanceof HttpError && (err.status === 404 || err.status === 501)) {
      return normalizePreferences({
        ...DEFAULT_APPROVAL_PREFERENCES,
        ...patch,
        channels: { ...DEFAULT_APPROVAL_PREFERENCES.channels, ...(patch.channels || {}) },
      });
    }
    throw err;
  }
}
