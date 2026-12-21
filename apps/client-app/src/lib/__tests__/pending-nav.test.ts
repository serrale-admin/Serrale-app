import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clearPendingNav,
  consumePendingNav,
  inboxRequestRoute,
  readPendingNav,
  savePendingNav,
} from '../pending-nav';

describe('pending-nav', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('builds an inbox deep-link for a request id', () => {
    expect(inboxRequestRoute('req-123')).toBe('/provider/inbox?requestId=req-123');
  });

  it('saves, reads, and consumes a pending route', async () => {
    await savePendingNav('/provider/inbox?requestId=req-1', 'req-1');
    const pending = await readPendingNav();
    expect(pending?.route).toBe('/provider/inbox?requestId=req-1');
    expect(pending?.requestId).toBe('req-1');

    const consumed = await consumePendingNav();
    expect(consumed?.requestId).toBe('req-1');
    expect(await readPendingNav()).toBeNull();
  });

  it('rejects unsafe absolute URLs via safeNextRoute', async () => {
    await savePendingNav('https://evil.test/phish', 'x');
    const pending = await readPendingNav();
    expect(pending?.route).toBe('/(tabs)/profile');
    await clearPendingNav();
  });
});
