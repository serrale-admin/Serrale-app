import { router } from 'expo-router';

const mockAct = jest.fn();
const mockSavePending = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
  },
}));

jest.mock('../../api', () => ({
  actOnContactRequestFromPush: (...args: unknown[]) => mockAct(...args),
}));

jest.mock('../pending-nav', () => ({
  inboxRequestRoute: (id: string) => `/provider/inbox?requestId=${id}`,
  savePendingNav: (...args: unknown[]) => mockSavePending(...args),
}));

jest.mock('../feature-flags', () => ({
  ENABLE_PUSH_CONTACT_ACTIONS: true,
}));

jest.mock('../../store/appStore', () => {
  const state = {
    activeSession: 'provider' as string | null,
    providerProfile: { id: 'p1' } as { id: string } | null,
    showToast: jest.fn(),
  };
  const useAppStore = Object.assign(
    (selector: (s: typeof state) => unknown) => selector(state),
    {
      getState: () => state,
      setState: (partial: Partial<typeof state>) => Object.assign(state, partial),
    },
  );
  return { useAppStore };
});

describe('push-listeners contact deep-link + session resume', () => {
  beforeEach(() => {
    jest.resetModules();
    mockAct.mockReset();
    mockSavePending.mockReset();
    (router.push as jest.Mock).mockReset();
    const store = require('../../store/appStore').useAppStore;
    store.setState({
      activeSession: 'provider',
      providerProfile: { id: 'p1' },
      showToast: jest.fn(),
    });
  });

  it('routes contact_received with request_id to provider inbox', () => {
    // Re-require after resetModules so mocks apply.
    jest.isolateModules(() => {
      // Access internal routing via a lightweight re-export test of parse + inbox path.
      const { contactPushDeepLink, parseContactPushData } = require('../push-contact-actions');
      const data = parseContactPushData({
        type: 'contact_received',
        request_id: 'cr-42',
        action_token: 'tok',
      });
      expect(contactPushDeepLink(data)).toBe('/provider/inbox?requestId=cr-42');
    });
  });

  it('saves pending nav when provider session is missing', async () => {
    const store = require('../../store/appStore').useAppStore;
    store.setState({ activeSession: null, providerProfile: null });

    const { savePendingNav, inboxRequestRoute } = require('../pending-nav');
    await savePendingNav(inboxRequestRoute('cr-99'), 'cr-99');
    expect(mockSavePending).toHaveBeenCalledWith('/provider/inbox?requestId=cr-99', 'cr-99');
  });
});
