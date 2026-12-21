import {
  __resetMockApprovalPreferences,
  fetchApprovalPreferences,
  updateApprovalPreferences,
} from '../approval-preferences';
import {
  __resetMockTelegramLink,
  __setMockTelegramLinked,
  fetchTelegramLinkStatus,
  mintTelegramLinkToken,
  revokeTelegramLink,
} from '../telegram-link';
import {
  actOnContactRequestFromPush,
  acceptContactRequest,
  fetchCustomerContactRequestDetail,
  fetchProviderContactInbox,
} from '../contact';

describe('mock approval preferences', () => {
  beforeEach(() => {
    __resetMockApprovalPreferences();
  });

  it('returns defaults and persists patches', async () => {
    const initial = await fetchApprovalPreferences();
    expect(initial.approval_mode).toBe('request_first');
    const updated = await updateApprovalPreferences({
      approval_mode: 'auto_approve_verified',
      channels: { sms: true },
      daily_alert_cap: 10,
    });
    expect(updated.approval_mode).toBe('auto_approve_verified');
    expect(updated.channels.sms).toBe(true);
    expect(updated.daily_alert_cap).toBe(10);
  });
});

describe('mock telegram link', () => {
  beforeEach(() => {
    __resetMockTelegramLink();
  });

  it('mints a deep link and supports revoke from linked state', async () => {
    const unlinked = await fetchTelegramLinkStatus();
    expect(unlinked.status).toBe('unlinked');
    const token = await mintTelegramLinkToken();
    expect(token.deep_link).toContain('t.me');
    expect((await fetchTelegramLinkStatus()).status).toBe('pending');

    __setMockTelegramLinked();
    expect((await fetchTelegramLinkStatus()).status).toBe('linked');
    const revoked = await revokeTelegramLink();
    expect(revoked.status).toBe('revoked');
  });
});

describe('mock contact push action + timeline detail', () => {
  it('accepts via signed action token and rejects missing token', async () => {
    await expect(
      actOnContactRequestFromPush({ id: 'mock-cr-pending-1', action: 'accept', actionToken: '' }),
    ).rejects.toThrow(/token/i);
    const accepted = await actOnContactRequestFromPush({
      id: 'mock-cr-pending-1',
      action: 'accept',
      actionToken: 'tok',
    });
    expect(accepted.request.status).toBe('accepted');
  });

  it('returns reveal window after accept in customer detail', async () => {
    const detail = await fetchCustomerContactRequestDetail('mock-accepted-1');
    expect(detail.timeline.some((e) => e.type === 'accepted')).toBe(true);
    expect(detail.reveal?.available).toBe(true);
    expect(detail.reveal?.phone).toBeTruthy();
  });

  it('lists pending inbox rows with expiry', async () => {
    const inbox = await fetchProviderContactInbox();
    expect(inbox.requests.length).toBeGreaterThan(0);
    expect(inbox.requests[0].expires_at).toBeTruthy();
    const declined = await acceptContactRequest(inbox.requests[0].id);
    expect(declined.request.status).toBe('accepted');
  });
});
