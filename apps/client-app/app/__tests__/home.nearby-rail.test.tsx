import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import * as api from '../../src/api';
import { labelsFor } from '../../src/lib/labels';
import { useAppStore } from '../../src/store/appStore';
import HomeScreen from '../(tabs)/home';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}));

jest.mock('../../src/lib/nearby-location', () => ({
  requestNearbyCoords: jest.fn(),
}));

jest.mock('../../src/api', () => ({
  getCategories: jest.fn(),
  getNearbyProviders: jest.fn(),
  getNearbyByCoords: jest.fn(),
  getVerifiedProviders: jest.fn(),
  getRecentWork: jest.fn(),
}));

jest.mock('../../src/lib/env', () => ({
  USE_MOCK: false,
  API_BASE_URL: 'https://api.serrale.com/api',
  DIRECTORY: '/public-directory',
}));

import { requestNearbyCoords } from '../../src/lib/nearby-location';

const PROVIDER = {
  id: 'p1',
  name: 'Abebe',
  service: 'Plumber',
  categoryId: 'plumbers',
  rating: 0,
  reviewCount: 0,
  area: 'Bole',
  verified: false,
  adminReviewed: true,
  availableToday: false,
  hasPastWork: false,
  exp: 4,
  price: 'Standard' as const,
  description: '',
};

function renderHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const view = render(<HomeScreen />, { wrapper });
  return { client, ...view };
}

describe('Home nearby rail actions + labels', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({
      lang: 'en',
      area: 'Addis Ababa',
      loggedIn: false,
      sessionReady: true,
      filters: { ...useAppStore.getState().filters, engagement: '' },
    });
    (api.getCategories as jest.Mock).mockResolvedValue([]);
    (api.getNearbyProviders as jest.Mock).mockResolvedValue([PROVIDER]);
    (api.getVerifiedProviders as jest.Mock).mockResolvedValue([]);
    (api.getRecentWork as jest.Mock).mockResolvedValue([]);
    (api.getNearbyByCoords as jest.Mock).mockResolvedValue({
      items: [],
      nearby: false,
      fallback: 'area',
    });
  });

  it('shows honest Addis area title (not Nearby) when GPS is off', async () => {
    const en = labelsFor('en');
    renderHome();
    await waitFor(() => {
      expect(screen.getByText('Providers in Addis Ababa')).toBeTruthy();
    });
    expect(screen.queryByText(en.nearbyTitle)).toBeNull();
    expect(screen.getAllByText(en.viewAll).length).toBeGreaterThan(0);
    expect(screen.getByText(en.nearMeAction)).toBeTruthy();
  });

  it('View all navigates to /providers without requesting GPS', async () => {
    const en = labelsFor('en');
    renderHome();
    await waitFor(() => expect(screen.getAllByText(en.viewAll).length).toBeGreaterThan(0));
    // Nearby rail is the first section that exposes View all.
    fireEvent.press(screen.getAllByLabelText(en.viewAll)[0]);
    expect(mockPush).toHaveBeenCalledWith('/providers');
    expect(requestNearbyCoords).not.toHaveBeenCalled();
  });

  it('Near me requests location; deny keeps area providers and shows retryable hint', async () => {
    const en = labelsFor('en');
    (requestNearbyCoords as jest.Mock).mockResolvedValue({ permission: 'denied', coords: null });
    renderHome();
    await waitFor(() => expect(screen.getByText(en.nearMeAction)).toBeTruthy());
    fireEvent.press(screen.getByText(en.nearMeAction));
    await waitFor(() => expect(requestNearbyCoords).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByText(en.home.locationDenied)).toBeTruthy());
    expect(screen.getByText(en.home.locationRetry)).toBeTruthy();
    // Area providers remain visible — rail never empty when area results exist.
    await waitFor(() => expect(screen.getByText('Abebe')).toBeTruthy());
  });

  it('Amharic labels use አዲስ አበባ (not Latin Addis Ababa) in area title', async () => {
    useAppStore.setState({ lang: 'am' });
    const am = labelsFor('am');
    renderHome();
    await waitFor(() => {
      expect(screen.getByText('በአዲስ አበባ ያሉ ባለሙያዎች')).toBeTruthy();
    });
    expect(screen.queryByText(/በAddis Ababa/)).toBeNull();
    expect(screen.getByText(am.nearMeAction)).toBeTruthy();
    expect(screen.getAllByText(am.viewAll).length).toBeGreaterThan(0);
  });
});
