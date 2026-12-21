import type {
  ApprovalPreferences,
  ApprovalPreferencesPatch,
} from '../serrale/approval-preferences';
import { DEFAULT_APPROVAL_PREFERENCES } from '../serrale/approval-preferences';

let mockPrefs: ApprovalPreferences = {
  ...DEFAULT_APPROVAL_PREFERENCES,
  channels: { ...DEFAULT_APPROVAL_PREFERENCES.channels },
  quiet_hours: DEFAULT_APPROVAL_PREFERENCES.quiet_hours
    ? { ...DEFAULT_APPROVAL_PREFERENCES.quiet_hours }
    : null,
};

export async function fetchApprovalPreferences(): Promise<ApprovalPreferences> {
  return {
    ...mockPrefs,
    channels: { ...mockPrefs.channels },
    quiet_hours: mockPrefs.quiet_hours ? { ...mockPrefs.quiet_hours } : null,
  };
}

export async function updateApprovalPreferences(
  patch: ApprovalPreferencesPatch,
): Promise<ApprovalPreferences> {
  mockPrefs = {
    ...mockPrefs,
    ...patch,
    channels: { ...mockPrefs.channels, ...(patch.channels || {}) },
    quiet_hours:
      patch.quiet_hours === undefined
        ? mockPrefs.quiet_hours
        : patch.quiet_hours
          ? { ...patch.quiet_hours }
          : null,
  };
  return fetchApprovalPreferences();
}

/** Test helper — reset in-memory prefs between Jest cases. */
export function __resetMockApprovalPreferences(): void {
  mockPrefs = {
    ...DEFAULT_APPROVAL_PREFERENCES,
    channels: { ...DEFAULT_APPROVAL_PREFERENCES.channels },
    quiet_hours: DEFAULT_APPROVAL_PREFERENCES.quiet_hours
      ? { ...DEFAULT_APPROVAL_PREFERENCES.quiet_hours }
      : null,
  };
}
