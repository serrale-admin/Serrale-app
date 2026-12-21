import {
  CONTACT_ACTION_ACCEPT,
  CONTACT_ACTION_DECLINE,
  CONTACT_REQUEST_CATEGORY,
  contactPushDeepLink,
  isSafeContactPushContent,
  parseContactPushData,
  resolveContactPushAction,
} from '../push-contact-actions';

describe('push contact actions', () => {
  it('exposes Accept/Decline category identifiers', () => {
    expect(CONTACT_REQUEST_CATEGORY).toBe('contact_request_approval');
    expect(CONTACT_ACTION_ACCEPT).toBe('ACCEPT_CONTACT');
    expect(CONTACT_ACTION_DECLINE).toBe('DECLINE_CONTACT');
  });

  it('resolves action identifiers', () => {
    expect(resolveContactPushAction(CONTACT_ACTION_ACCEPT)).toBe('accept');
    expect(resolveContactPushAction(CONTACT_ACTION_DECLINE)).toBe('decline');
    expect(resolveContactPushAction('default')).toBe('open');
  });

  it('parses contact push payloads and builds inbox deep links', () => {
    expect(parseContactPushData({ type: 'job_application' })).toBeNull();
    const parsed = parseContactPushData({
      type: 'contact_received',
      request_id: 'cr-9',
      action_token: 'tok',
    });
    expect(parsed?.request_id).toBe('cr-9');
    expect(contactPushDeepLink(parsed!)).toBe('/provider/inbox?requestId=cr-9');
  });

  it('blocks notification content that contains phone PII', () => {
    expect(
      isSafeContactPushContent({
        title: 'New request',
        body: 'Plumbing · Bole',
        data: { type: 'contact_received', request_id: 'x', action_token: 'y' },
      }),
    ).toBe(true);
    expect(
      isSafeContactPushContent({
        title: 'New request',
        body: 'Call 0911234567',
        data: { type: 'contact_received', request_id: 'x' },
      }),
    ).toBe(false);
  });
});
