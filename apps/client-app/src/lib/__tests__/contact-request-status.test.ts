import {
  assertNoPhoneInNotification,
  buildContactTimeline,
  canActOnContactRequest,
  contactActionBlockReason,
  formatCountdown,
  isContactRequestExpired,
  msUntilExpiry,
  notificationBodyContainsPhone,
  normalizeContactStatus,
} from '../contact-request-status';

describe('normalizeContactStatus', () => {
  it('maps known statuses and falls back to pending', () => {
    expect(normalizeContactStatus('Accepted')).toBe('accepted');
    expect(normalizeContactStatus('provider_notified')).toBe('provider_notified');
    expect(normalizeContactStatus('weird')).toBe('pending');
  });
});

describe('expiry + action guards', () => {
  const now = Date.parse('2026-12-21T12:00:00.000Z');

  it('detects expired by status or expires_at', () => {
    expect(isContactRequestExpired('expired', null, now)).toBe(true);
    expect(
      isContactRequestExpired('pending', '2026-12-21T11:00:00.000Z', now),
    ).toBe(true);
    expect(
      isContactRequestExpired('pending', '2026-12-21T13:00:00.000Z', now),
    ).toBe(false);
  });

  it('blocks expired / paused / blocked / already-acted requests', () => {
    expect(
      contactActionBlockReason({
        status: 'pending',
        expiresAt: '2026-12-21T11:00:00.000Z',
        nowMs: now,
      }),
    ).toBe('expired');
    expect(
      contactActionBlockReason({ status: 'pending', providerPaused: true, nowMs: now }),
    ).toBe('paused');
    expect(
      contactActionBlockReason({ status: 'pending', pairBlocked: true, nowMs: now }),
    ).toBe('blocked');
    expect(
      contactActionBlockReason({ status: 'accepted', nowMs: now }),
    ).toBe('already_acted');
    expect(
      canActOnContactRequest({
        status: 'pending',
        expiresAt: '2026-12-21T13:00:00.000Z',
        nowMs: now,
      }),
    ).toBe(true);
  });

  it('formats countdown in EN and AM', () => {
    expect(formatCountdown(0, 'en')).toBe('Expired');
    expect(formatCountdown(90 * 60_000, 'en')).toMatch(/1h/);
    expect(formatCountdown(90 * 60_000, 'am')).toMatch(/ሰዓት/);
    expect(msUntilExpiry('2026-12-21T13:00:00.000Z', now)).toBe(3_600_000);
  });
});

describe('timeline synthesis', () => {
  it('uses explicit events when provided', () => {
    const events = buildContactTimeline({
      status: 'accepted',
      createdAt: '2026-12-21T10:00:00.000Z',
      events: [
        { type: 'sent', at: '2026-12-21T10:00:00.000Z' },
        { type: 'accepted', at: '2026-12-21T11:00:00.000Z' },
      ],
    });
    expect(events.map((e) => e.type)).toEqual(['sent', 'accepted']);
  });

  it('synthesizes from status when events missing', () => {
    const events = buildContactTimeline({
      status: 'reminded',
      createdAt: '2026-12-21T10:00:00.000Z',
      updatedAt: '2026-12-21T12:00:00.000Z',
    });
    expect(events.map((e) => e.type)).toEqual(['sent', 'provider_notified', 'reminded']);
  });
});

describe('no-PII notification assertions', () => {
  it('flags Ethiopian and international phone shapes in body/title', () => {
    expect(notificationBodyContainsPhone('Call me at 0911234567')).toBe(true);
    expect(notificationBodyContainsPhone('Reach +251911234567')).toBe(true);
    expect(notificationBodyContainsPhone('Plumbing · Bole · Morning')).toBe(false);
  });

  it('rejects phone-shaped data keys even without digit values', () => {
    expect(
      assertNoPhoneInNotification({
        title: 'New contact request',
        body: 'Plumbing in Bole',
        data: { type: 'contact_received', request_id: 'abc' },
      }).ok,
    ).toBe(true);
    expect(
      assertNoPhoneInNotification({
        title: 'New contact request',
        body: 'Plumbing in Bole',
        data: { phone: 'hidden' },
      }),
    ).toEqual({ ok: false, field: 'data.phone' });
    expect(
      assertNoPhoneInNotification({
        body: 'Customer 0911234567 wants help',
      }),
    ).toEqual({ ok: false, field: 'body' });
  });
});
