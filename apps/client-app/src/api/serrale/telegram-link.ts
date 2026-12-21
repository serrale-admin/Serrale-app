import { DIRECTORY } from '../../lib/env';
import { ENABLE_TELEGRAM_LINK } from '../../lib/feature-flags';
import { HttpError, http } from '../../lib/http';
import { providerSession } from '../../lib/provider-session';

export type TelegramLinkStatus = 'unlinked' | 'linked' | 'pending' | 'revoked';

export interface TelegramLinkState {
  status: TelegramLinkStatus;
  linked_at?: string | null;
  bot_username?: string | null;
  /** True when live bot env is configured on the server. */
  bot_configured?: boolean;
}

export interface TelegramLinkToken {
  deep_link: string;
  expires_at: string;
  token_id?: string;
}

async function providerToken(): Promise<string> {
  const record = await providerSession.read();
  if (!record?.sessionToken) {
    return Promise.reject(new Error('Provider session not found. Log in again.'));
  }
  return record.sessionToken;
}

function normalizeStatus(raw: string | null | undefined): TelegramLinkStatus {
  const value = (raw ?? 'unlinked').trim().toLowerCase();
  if (value === 'linked' || value === 'pending' || value === 'revoked') return value;
  return 'unlinked';
}

/**
 * GET /providers/me/telegram-link.
 * Graceful fallback when flag off or endpoint missing.
 */
export async function fetchTelegramLinkStatus(): Promise<TelegramLinkState> {
  if (!ENABLE_TELEGRAM_LINK) {
    return { status: 'unlinked', bot_configured: false };
  }
  try {
    const token = await providerToken();
    const data = await http<TelegramLinkState>(`${DIRECTORY}/providers/me/telegram-link`, { token });
    return {
      status: normalizeStatus(data?.status),
      linked_at: data?.linked_at ?? null,
      bot_username: data?.bot_username ?? null,
      bot_configured: data?.bot_configured !== false,
    };
  } catch (err) {
    if (err instanceof HttpError && (err.status === 404 || err.status === 501)) {
      return { status: 'unlinked', bot_configured: false };
    }
    throw err;
  }
}

/** Mint a single-use deep-link token (30 min server expiry). */
export async function mintTelegramLinkToken(): Promise<TelegramLinkToken> {
  if (!ENABLE_TELEGRAM_LINK) {
    return Promise.reject(new Error('Telegram linking is not enabled yet.'));
  }
  const token = await providerToken();
  try {
    return await http<TelegramLinkToken>(`${DIRECTORY}/providers/me/telegram-link/token`, {
      method: 'POST',
      token,
      body: {},
    });
  } catch (err) {
    if (err instanceof HttpError && (err.status === 404 || err.status === 501)) {
      return Promise.reject(new Error('Telegram linking is not available on the server yet.'));
    }
    throw err;
  }
}

/** Revoke the current Telegram chat binding (e.g. after phone change / rebind). */
export async function revokeTelegramLink(): Promise<TelegramLinkState> {
  if (!ENABLE_TELEGRAM_LINK) {
    return { status: 'unlinked', bot_configured: false };
  }
  const token = await providerToken();
  try {
    const data = await http<TelegramLinkState>(`${DIRECTORY}/providers/me/telegram-link/revoke`, {
      method: 'POST',
      token,
      body: {},
    });
    return {
      status: normalizeStatus(data?.status ?? 'revoked'),
      linked_at: null,
      bot_username: data?.bot_username ?? null,
      bot_configured: data?.bot_configured !== false,
    };
  } catch (err) {
    if (err instanceof HttpError && (err.status === 404 || err.status === 501)) {
      return { status: 'unlinked', bot_configured: false };
    }
    throw err;
  }
}
