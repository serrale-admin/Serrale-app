/**
 * Persist a post-login resume target when a deep link hits an expired session.
 * Survives OTP re-login so the provider lands back on the exact contact request.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { safeNextRoute } from './safe-route';

const KEY = 'serrale.pending_nav.v1';

export interface PendingNav {
  route: string;
  /** Optional contact-request id for inbox deep-link highlight. */
  requestId?: string;
  savedAt: string;
}

export async function savePendingNav(route: string, requestId?: string): Promise<void> {
  const safe = safeNextRoute(route);
  const payload: PendingNav = {
    route: safe,
    requestId: requestId || undefined,
    savedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(KEY, JSON.stringify(payload));
}

export async function readPendingNav(): Promise<PendingNav | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingNav;
    if (!parsed?.route || typeof parsed.route !== 'string') return null;
    return {
      route: safeNextRoute(parsed.route),
      requestId: typeof parsed.requestId === 'string' ? parsed.requestId : undefined,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function clearPendingNav(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

/** Build the inbox deep-link path for a specific contact request. */
export function inboxRequestRoute(requestId: string): string {
  const id = encodeURIComponent(requestId.trim());
  return `/provider/inbox?requestId=${id}`;
}

/**
 * Consume a pending nav target (read + clear). Returns null when none saved.
 * Call after successful provider OTP login.
 */
export async function consumePendingNav(): Promise<PendingNav | null> {
  const pending = await readPendingNav();
  if (pending) await clearPendingNav();
  return pending;
}
