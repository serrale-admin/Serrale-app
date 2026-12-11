import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import * as api from '../../api';
import { AREA_ALL } from '../../data/mock';
import { useNearbyProviders } from '../queries';

jest.mock('../../api', () => ({
  getNearbyProviders: jest.fn(),
  getNearbyByCoords: jest.fn(),
}));

function wrap() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    client,
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  };
}

const AREA_PROVIDER = {
  id: 'p-area',
  name: 'Area Pro',
  service: 'Plumber',
  categoryId: 'plumbers',
  rating: 0,
  reviewCount: 0,
  area: 'Bole',
  verified: false,
  adminReviewed: true,
  availableToday: false,
  hasPastWork: false,
  exp: 3,
  price: 'Standard' as const,
  description: '',
};

describe('useNearbyProviders GPS → area fallback', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses area browse when GPS is off and labels mode as city for Addis sentinel', async () => {
    (api.getNearbyProviders as jest.Mock).mockResolvedValue([AREA_PROVIDER]);
    const { wrapper, client } = wrap();
    const { result } = renderHook(() => useNearbyProviders(AREA_ALL, ''), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.mode).toBe('city');
    expect(result.current.data?.nearby).toBe(false);
    expect(result.current.data?.items).toEqual([AREA_PROVIDER]);
    expect(api.getNearbyByCoords).not.toHaveBeenCalled();
    client.clear();
  });

  it('falls back to area providers when GPS returns zero geo hits', async () => {
    (api.getNearbyByCoords as jest.Mock).mockResolvedValue({
      items: [],
      nearby: false,
      fallback: 'area',
    });
    (api.getNearbyProviders as jest.Mock).mockResolvedValue([AREA_PROVIDER]);
    const { wrapper, client } = wrap();
    const { result } = renderHook(
      () => useNearbyProviders('Bole', '', { lat: 9.01, lng: 38.76 }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.mode).toBe('area');
    expect(result.current.data?.fallback).toBe('area');
    expect(result.current.data?.items).toEqual([AREA_PROVIDER]);
    expect(api.getNearbyProviders).toHaveBeenCalledWith('Bole', 5, undefined);
    client.clear();
  });

  it('keeps GPS mode when nearby:true returns providers', async () => {
    const gpsPro = { ...AREA_PROVIDER, id: 'p-gps', distanceKm: 1.2 };
    (api.getNearbyByCoords as jest.Mock).mockResolvedValue({
      items: [gpsPro],
      nearby: true,
      fallback: null,
    });
    const { wrapper, client } = wrap();
    const { result } = renderHook(
      () => useNearbyProviders('Bole', '', { lat: 9.01, lng: 38.76 }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.mode).toBe('gps');
    expect(result.current.data?.nearby).toBe(true);
    expect(api.getNearbyProviders).not.toHaveBeenCalled();
    client.clear();
  });

  it('uses server-inlined area fallback providers without a second fetch', async () => {
    (api.getNearbyByCoords as jest.Mock).mockResolvedValue({
      items: [AREA_PROVIDER],
      nearby: false,
      fallback: 'area',
    });
    const { wrapper, client } = wrap();
    const { result } = renderHook(
      () => useNearbyProviders(AREA_ALL, '', { lat: 9.01, lng: 38.76 }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.mode).toBe('city');
    expect(result.current.data?.items).toEqual([AREA_PROVIDER]);
    expect(api.getNearbyProviders).not.toHaveBeenCalled();
    client.clear();
  });
});
