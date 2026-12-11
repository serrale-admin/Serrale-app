import type { ContactRequestPayload, ContactRequestRow, NearbyByCoordsResult } from '../serrale/contact';

export async function createContactRequest(
  providerId: string,
  body: ContactRequestPayload,
): Promise<{ request: ContactRequestRow; replayed: boolean }> {
  return {
    replayed: false,
    request: {
      id: `mock-cr-${providerId}`,
      provider_id: providerId,
      customer_id: 'mock-customer',
      service: body.service,
      general_area: body.general_area || null,
      preferred_time: body.preferred_time || null,
      status: 'pending',
      counter_message: null,
      created_at: new Date().toISOString(),
    },
  };
}

export async function fetchProviderContactInbox(): Promise<{ requests: ContactRequestRow[]; total: number }> {
  return { requests: [], total: 0 };
}

export async function acceptContactRequest(id: string): Promise<{ request: ContactRequestRow }> {
  return {
    request: {
      id,
      provider_id: 'mock',
      customer_id: 'mock-customer',
      service: 'Mock',
      general_area: null,
      preferred_time: null,
      status: 'accepted',
      counter_message: null,
      created_at: new Date().toISOString(),
    },
  };
}

export async function declineContactRequest(id: string): Promise<{ request: ContactRequestRow }> {
  const { request } = await acceptContactRequest(id);
  return { request: { ...request, status: 'declined' } };
}

export async function fetchContactActivity() {
  return { items: [], total: 0 };
}

export async function saveContactPreferences(_body: {
  contact_intent: 'hire' | 'offer' | 'both';
  contact_service_need?: string;
  contact_service_offer?: string;
}) {
  return { ok: true };
}

/**
 * Mock GPS nearby returns zero geo hits so the home rail exercises the
 * client area-fallback path (honest label; never empty when area providers exist).
 */
export async function getNearbyByCoords(_input: {
  lat: number;
  lng: number;
  radiusKm?: number;
  category?: string;
  limit?: number;
}): Promise<NearbyByCoordsResult> {
  return { items: [], nearby: false, fallback: 'area' };
}
