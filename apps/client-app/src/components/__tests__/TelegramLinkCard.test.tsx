import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Linking } from 'react-native';
import TelegramLinkCard from '../TelegramLinkCard';

const mockFetchStatus = jest.fn();
const mockMint = jest.fn();
const mockRevoke = jest.fn();

jest.mock('../../api', () => ({
  fetchTelegramLinkStatus: (...args: unknown[]) => mockFetchStatus(...args),
  mintTelegramLinkToken: (...args: unknown[]) => mockMint(...args),
  revokeTelegramLink: (...args: unknown[]) => mockRevoke(...args),
}));

jest.mock('../../lib/feature-flags', () => ({
  ENABLE_TELEGRAM_LINK: true,
}));

jest.mock('../../store/appStore', () => {
  const state = {
    activeSession: 'provider' as string,
    showToast: jest.fn(),
    lang: 'en' as const,
  };
  const useAppStore = (selector: (s: typeof state) => unknown) => selector(state);
  Object.assign(useAppStore, {
    getState: () => state,
    setState: (partial: Partial<typeof state>) => Object.assign(state, partial),
  });
  return { useAppStore };
});

function wrap(ui: ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('TelegramLinkCard', () => {
  beforeEach(() => {
    mockFetchStatus.mockReset();
    mockMint.mockReset();
    mockRevoke.mockReset();
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
  });

  it('shows unlinked status and opens deep link on CTA', async () => {
    mockFetchStatus.mockResolvedValue({
      status: 'unlinked',
      bot_configured: true,
      bot_username: 'SerraleContactBot',
    });
    mockMint.mockResolvedValue({
      deep_link: 'https://t.me/SerraleContactBot?start=tok',
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    });

    const screen = wrap(<TelegramLinkCard />);
    await waitFor(() => expect(screen.getByText('Telegram not linked')).toBeTruthy());
    fireEvent.press(screen.getByLabelText('Link Telegram'));
    await waitFor(() => expect(mockMint).toHaveBeenCalled());
    await waitFor(() =>
      expect(Linking.openURL).toHaveBeenCalledWith('https://t.me/SerraleContactBot?start=tok'),
    );
  });

  it('shows linked state with rebind + revoke actions', async () => {
    mockFetchStatus.mockResolvedValue({
      status: 'linked',
      bot_configured: true,
      linked_at: new Date().toISOString(),
    });
    mockRevoke.mockResolvedValue({ status: 'revoked', bot_configured: true });

    const screen = wrap(<TelegramLinkCard />);
    await waitFor(() => expect(screen.getByText('Telegram linked')).toBeTruthy());
    expect(screen.getByLabelText('Rebind Telegram')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Unlink Telegram'));
    await waitFor(() => expect(mockRevoke).toHaveBeenCalled());
  });

  it('disables CTA when bot is not configured', async () => {
    mockFetchStatus.mockResolvedValue({
      status: 'unlinked',
      bot_configured: false,
    });
    const screen = wrap(<TelegramLinkCard />);
    await waitFor(() =>
      expect(screen.getByText(/Telegram bot is not configured/i)).toBeTruthy(),
    );
    const cta = screen.getByLabelText('Link Telegram');
    expect(cta.props.accessibilityState?.disabled || cta.props.disabled).toBeTruthy();
  });
});
