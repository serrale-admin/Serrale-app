import type { TelegramLinkState, TelegramLinkToken } from '../serrale/telegram-link';

let mockState: TelegramLinkState = {
  status: 'unlinked',
  bot_configured: true,
  bot_username: 'SerraleContactBot',
};

export async function fetchTelegramLinkStatus(): Promise<TelegramLinkState> {
  return { ...mockState };
}

export async function mintTelegramLinkToken(): Promise<TelegramLinkToken> {
  mockState = { ...mockState, status: 'pending' };
  const expires = new Date(Date.now() + 30 * 60_000).toISOString();
  return {
    deep_link: 'https://t.me/SerraleContactBot?start=mock_token',
    expires_at: expires,
    token_id: 'mock-token-id',
  };
}

export async function revokeTelegramLink(): Promise<TelegramLinkState> {
  mockState = {
    status: 'revoked',
    bot_configured: mockState.bot_configured,
    bot_username: mockState.bot_username,
    linked_at: null,
  };
  return { ...mockState };
}

export function __resetMockTelegramLink(): void {
  mockState = {
    status: 'unlinked',
    bot_configured: true,
    bot_username: 'SerraleContactBot',
  };
}

/** Test helper to force a linked state. */
export function __setMockTelegramLinked(): void {
  mockState = {
    status: 'linked',
    bot_configured: true,
    bot_username: 'SerraleContactBot',
    linked_at: new Date().toISOString(),
  };
}
