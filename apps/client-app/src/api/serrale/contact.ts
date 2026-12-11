import { DIRECTORY } from '../../lib/env';
import { http } from '../../lib/http';
import type { Provider } from '../../types';
import { toProviderPage } from './adapters';
import type { ApiListPayload, ApiProvider } from './types';

export interface ContactRequestPayload {
  service: string;
  general_area?: string;
  preferred_time?: string;
  idempotency_key: string;
}

export interface ContactRequestRow {
  id: string;
  provider_id: string;
  customer_id: string;
  service: string;
  general_area: string | null;
  preferred_time: string | null;
  status: string;
  counter_message: string | null;
  created_at: string;
  customer_display_name?: string | null;
}

/** Create a private contact request (customer JWT required). */
export async function createContactRequest(
  providerId: string,
  body: ContactRequestPayload,
): Promise<{ request: ContactRequestRow; replayed: boolean }> {
  return http(`${DIRECTORY}/providers/${encodeURIComponent(providerId)}/contact-requests`, {
    method: 'POST',
    body,
  });
}

export async function fetchProviderContactInbox(): Promise<{ requests: ContactRequestRow[]; total: number }> {
  return http(`${DIRECTORY}/providers/me/contact-requests`, {
    query: { status: 'pending', limit: 30 },
  });
}

export async function acceptContactRequest(id: string): Promise<{ request: ContactRequestRow }> {
  return http(`${DIRECTORY}/providers/me/contact-requests/${encodeURIComponent(id)}/accept`, {
    method: 'POST',
    body: {},
  });
}

export async function declineContactRequest(id: string): Promise<{ request: ContactRequestRow }> {
  return http(`${DIRECTORY}/providers/me/contact-requests/${encodeURIComponent(id)}/decline`, {
    method: 'POST',
    body: {},
  });
}

export async function fetchContactActivity(): Promise<{
  items: { id: string; event_type: string; created_at: string; provider: { full_name: string } | null }[];
  total: number;
}> {
  return http(`${DIRECTORY}/customers/me/contact-activity`, { query: { limit: 40 } });
}

export async function saveContactPreferences(body: {
  contact_intent: 'hire' | 'offer' | 'both';
  contact_service_need?: string;
  contact_service_offer?: string;
}): Promise<unknown> {
  return http(`${DIRECTORY}/customers/me/contact-preferences`, { method: 'PATCH', body });
}

export interface NearbyByCoordsResult {
  items: Provider[];
  nearby: boolean;
  fallback?: 'area' | null;
}

/** Foreground GPS nearby via POST /nearby — never sends lat/lng as query params. */
export async function getNearbyByCoords(input: {
  lat: number;
  lng: number;
  radiusKm?: number;
  category?: string;
  limit?: number;
}): Promise<NearbyByCoordsResult> {
  const payload = await http<ApiListPayload<ApiProvider>>(`${DIRECTORY}/nearby`, {
    method: 'POST',
    body: {
      lat: input.lat,
      lng: input.lng,
      radius_km: input.radiusKm ?? 10,
      category: input.category,
      limit: input.limit ?? 20,
    },
  });
  const items = toProviderPage(payload, 0).items;
  return {
    items,
    nearby: payload?.nearby === true,
    fallback: payload?.fallback === 'area' ? 'area' : null,
  };
}
