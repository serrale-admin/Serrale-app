import { useMutation, useQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import * as api from '../api';
import type { VerifyArgs } from '../api';
import { AREA_ALL, OUTSIDE_ADDIS, isEthiopiaRegionName } from '../data/mock';
import { generateRequestId } from '../lib/request-policy';
import { useAppStore } from '../store/appStore';
import type { LocationScope, Provider, ProviderQuery, ServiceRequest } from '../types';

/** How the home nearby rail sourced its rows (drives honest EN/AM titles). */
export type NearbyRailMode = 'gps' | 'area' | 'city';

export interface NearbyRailResult {
  items: Provider[];
  mode: NearbyRailMode;
  nearby: boolean;
  fallback?: 'area' | null;
}

export const keys = {
  categories: ['categories'] as const,
  categoryGroups: (q: string) => ['categories', 'groups', q] as const,
  category: (id: string) => ['category', id] as const,
  providers: (q: ProviderQuery) => ['providers', q] as const,
  provider: (id: string) => ['provider', id] as const,
  nearby: (area: string, engagement = '', gpsKey = '', scope = 'addis_ababa') =>
    ['providers', 'nearby', area, engagement, gpsKey, scope] as const,
  verified: (engagement = '') => ['providers', 'verified', engagement] as const,
  recentWork: ['pastwork', 'recent'] as const,
  providerWork: (id: string) => ['pastwork', id] as const,
  reviews: (id: string) => ['reviews', id] as const,
  customerProfile: ['customer', 'profile'] as const,
  providerAccount: ['provider', 'account'] as const,
};

export const useCategories = () =>
  useQuery({ queryKey: keys.categories, queryFn: api.getCategories });

export const useCategoryGroups = (query: string) =>
  useQuery({ queryKey: keys.categoryGroups(query), queryFn: () => api.getCategoryGroups(query) });

export const useCategory = (id: string) =>
  useQuery({ queryKey: keys.category(id), queryFn: () => api.getCategory(id), enabled: !!id });

export const useProviders = (query: ProviderQuery) =>
  useQuery({ queryKey: keys.providers(query), queryFn: () => api.getProviders(query) });

export const useProvider = (id: string) =>
  useQuery({ queryKey: keys.provider(id), queryFn: () => api.getProvider(id), enabled: !!id });

/**
 * Home nearby rail. GPS is optional (Near me only). When GPS returns 0
 * geo-tagged matches, fall back to area/city browse so the rail is never
 * empty while area providers exist. Labels must use `mode` — never claim
 * "Nearby" for area fallback.
 */
export const useNearbyProviders = (
  area: string,
  engagement = '',
  coords?: { lat: number; lng: number } | null,
  location?: { locationScope?: LocationScope; regionSlug?: string | null; cityName?: string | null },
) => {
  const outside =
    location?.locationScope === 'outside_addis' ||
    area === OUTSIDE_ADDIS ||
    isEthiopiaRegionName(area);
  const scope: LocationScope = outside ? 'outside_addis' : 'addis_ababa';
  const locArgs = {
    locationScope: scope,
    regionSlug: location?.regionSlug || undefined,
    cityName: location?.cityName || undefined,
  };

  return useQuery({
    queryKey: keys.nearby(
      area,
      engagement,
      coords ? `${coords.lat.toFixed(3)},${coords.lng.toFixed(3)}` : '',
      `${scope}:${location?.regionSlug || ''}`,
    ),
    queryFn: async (): Promise<NearbyRailResult> => {
      const areaMode: NearbyRailMode = !outside && area === AREA_ALL ? 'city' : 'area';
      if (!coords) {
        const items = await api.getNearbyProviders(area, 5, engagement || undefined, locArgs);
        if (items.length > 0 || area === AREA_ALL || outside) {
          return { items, mode: areaMode, nearby: false };
        }
        // Addis-only: selected neighbourhood 0 → city-wide second stage.
        // Outside browse must never fall back into Addis providers.
        const cityItems = await api.getNearbyProviders(AREA_ALL, 5, engagement || undefined, {
          locationScope: 'addis_ababa',
        });
        return {
          items: cityItems,
          mode: cityItems.length ? 'city' : areaMode,
          nearby: false,
          fallback: cityItems.length ? 'area' : undefined,
        };
      }

      const gps = await api.getNearbyByCoords({
        lat: coords.lat,
        lng: coords.lng,
        radiusKm: 10,
        limit: 5,
      });

      // True GPS hits (or server already inlined area fallback providers).
      if (gps.nearby && gps.items.length > 0) {
        return { items: gps.items, mode: 'gps', nearby: true };
      }
      if (gps.fallback === 'area' && gps.items.length > 0) {
        return { items: gps.items, mode: areaMode, nearby: false, fallback: 'area' };
      }

      // Old backends / empty geo: client-side area refetch so the rail stays usable.
      const areaItems = await api.getNearbyProviders(area, 5, engagement || undefined, locArgs);
      if (areaItems.length > 0) {
        return {
          items: areaItems,
          mode: areaMode,
          nearby: false,
          fallback: 'area',
        };
      }

      // Addis-only city-wide fallback — never mix Outside into Addis default.
      if (!outside && area !== AREA_ALL) {
        const cityItems = await api.getNearbyProviders(AREA_ALL, 5, engagement || undefined, {
          locationScope: 'addis_ababa',
        });
        if (cityItems.length > 0) {
          return {
            items: cityItems,
            mode: 'city',
            nearby: false,
            fallback: 'area',
          };
        }
      }

      return {
        items: areaItems,
        mode: areaMode,
        nearby: false,
        fallback: 'area',
      };
    },
  });
};

export const useVerifiedProviders = (engagement = '') =>
  useQuery({
    queryKey: keys.verified(engagement),
    queryFn: () => api.getVerifiedProviders(8, engagement || undefined),
  });

export const useRecentWork = () =>
  useQuery({ queryKey: keys.recentWork, queryFn: () => api.getRecentWork() });

export const useProviderWork = (id: string) =>
  useQuery({ queryKey: keys.providerWork(id), queryFn: () => api.getProviderPastWork(id), enabled: !!id });

export const useProviderReviews = (id: string) =>
  useQuery({ queryKey: keys.reviews(id), queryFn: () => api.getProviderReviews(id, 10), enabled: !!id });

export const useReviewEligibility = (id: string, enabled = true) => {
  const loggedIn = useAppStore((s) => s.loggedIn);
  return useQuery({
    // Include loggedIn so eligibility refetches after login/logout (Bearer present).
    queryKey: ['reviews', 'eligibility', id, loggedIn] as const,
    queryFn: () => api.getReviewEligibility(id),
    enabled: !!id && enabled,
    staleTime: 30_000,
  });
};
/**
 * Service-request submission with a stable Idempotency-Key per LOGICAL
 * submission: the key is minted on the first attempt and reused across
 * retry-taps (offline/timeout → error → tap again), so the backend replays the
 * original result instead of creating a duplicate lead. Only a confirmed
 * success clears the key; the next distinct submission then gets a fresh one.
 */
export const useCreateRequest = () => {
  const keyRef = useRef<string | null>(null);
  return useMutation({
    mutationFn: (input: ServiceRequest) => {
      if (!keyRef.current) keyRef.current = generateRequestId();
      return api.createServiceRequest(input, keyRef.current);
    },
    onSuccess: () => {
      keyRef.current = null;
    },
  });
};


export const useRequestCustomerOtp = (purpose: 'directory_customer_login' | 'directory_customer_request') =>
  useMutation({
    mutationKey: ['requestOtp', purpose],
    mutationFn: (v: { phone: string; idempotencyKey?: string }) =>
      api.requestOtp(v.phone, purpose, v.idempotencyKey),
  });

/** Default customer login OTP — existing account required. */
export const useRequestOtp = () => useRequestCustomerOtp('directory_customer_login');

/** Request-tab / new-customer OTP — may create account on session exchange. */
export const useRequestCustomerSignupOtp = () => useRequestCustomerOtp('directory_customer_request');

export const useVerifyCustomerOtp = (purpose: 'directory_customer_login' | 'directory_customer_request') =>
  useMutation({
    mutationKey: ['verifyOtp', purpose],
    mutationFn: (v: { phone: string; code: string; challengeId: string }) =>
      api.verifyOtp({ phone: v.phone, code: v.code, challengeId: v.challengeId, purpose } satisfies VerifyArgs),
  });

export const useVerifyOtp = () => useVerifyCustomerOtp('directory_customer_login');

export const useVerifyCustomerSignupOtp = () => useVerifyCustomerOtp('directory_customer_request');

export const useRequestProviderOtp = () =>
  useMutation({
    mutationKey: ['requestProviderOtp'],
    mutationFn: (v: { phone: string; idempotencyKey?: string }) =>
      api.requestOtp(v.phone, 'directory_provider_login', v.idempotencyKey),
  });

export const useVerifyProviderOtp = () =>
  useMutation({
    mutationKey: ['verifyProviderOtp'],
    mutationFn: (v: { phone: string; code: string; challengeId: string }) =>
      api.verifyOtp({ phone: v.phone, code: v.code, challengeId: v.challengeId, purpose: 'directory_provider_login' } satisfies VerifyArgs),
  });

export const useLoginProvider = () =>
  useMutation({
    mutationFn: (v: { verifyToken: string; phone: string }) => api.loginProvider(v.verifyToken, v.phone),
  });

export const useCustomerProfile = (enabled = true) =>
  useQuery({ queryKey: keys.customerProfile, queryFn: () => api.fetchCustomerMe(), enabled });

export const useProviderAccount = (enabled = true) =>
  useQuery({ queryKey: keys.providerAccount, queryFn: () => api.fetchProviderMe(), enabled });

export const useUpdateCustomerProfile = () =>
  useMutation({
    mutationFn: (payload: Parameters<typeof api.updateCustomerProfile>[0]) => api.updateCustomerProfile(payload),
  });

export const useUpdateProviderProfile = () =>
  useMutation({
    mutationFn: (payload: Parameters<typeof api.updateProviderProfile>[0]) => api.updateProviderProfile(payload),
  });
