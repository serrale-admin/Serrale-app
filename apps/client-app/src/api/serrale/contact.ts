import { DIRECTORY } from '../../lib/env';
import { ENABLE_CONTACT_TIMELINE, ENABLE_PUSH_CONTACT_ACTIONS } from '../../lib/feature-flags';
import { HttpError, http } from '../../lib/http';
import type {
  ContactActionBlockReason,
  ContactTimelineEvent,
} from '../../lib/contact-request-status';
import { providerSession } from '../../lib/provider-session';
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
  updated_at?: string | null;
  expires_at?: string | null;
  customer_display_name?: string | null;
  customer_verified?: boolean | null;
  action_blocked_reason?: ContactActionBlockReason;
  provider_paused?: boolean | null;
  pair_blocked?: boolean | null;
}

export interface ContactRevealWindow {
  available: boolean;
  expires_at?: string | null;
  /** Present only when reveal is unlocked for this authenticated viewer. */
  phone?: string | null;
  whatsapp?: string | null;
  reason?: string | null;
  revoked?: boolean;
}

export interface CustomerContactRequestDetail {
  request: ContactRequestRow & {
    provider_name?: string | null;
  };
  timeline: ContactTimelineEvent[];
  reveal?: ContactRevealWindow | null;
}

async function providerToken(): Promise<string | undefined> {
  const record = await providerSession.read();
  return record?.sessionToken || undefined;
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

export async function fetchProviderContactInbox(options?: {
  status?: string;
  requestId?: string;
}): Promise<{ requests: ContactRequestRow[]; total: number }> {
  const token = await providerToken();
  return http(`${DIRECTORY}/providers/me/contact-requests`, {
    token,
    query: {
      status: options?.status ?? 'pending',
      limit: 30,
      request_id: options?.requestId,
    },
  });
}

export async function fetchProviderContactRequest(
  id: string,
): Promise<{ request: ContactRequestRow }> {
  const token = await providerToken();
  try {
    return await http(`${DIRECTORY}/providers/me/contact-requests/${encodeURIComponent(id)}`, {
      token,
    });
  } catch (err) {
    if (err instanceof HttpError && (err.status === 404 || err.status === 501)) {
      // Fallback: scan inbox for the row when detail endpoint is not enabled yet.
      const inbox = await fetchProviderContactInbox({ status: 'pending' });
      const found = inbox.requests.find((r) => r.id === id);
      if (found) return { request: found };
    }
    throw err;
  }
}

export async function acceptContactRequest(id: string): Promise<{ request: ContactRequestRow }> {
  const token = await providerToken();
  return http(`${DIRECTORY}/providers/me/contact-requests/${encodeURIComponent(id)}/accept`, {
    method: 'POST',
    token,
    body: {},
  });
}

export async function declineContactRequest(id: string): Promise<{ request: ContactRequestRow }> {
  const token = await providerToken();
  return http(`${DIRECTORY}/providers/me/contact-requests/${encodeURIComponent(id)}/decline`, {
    method: 'POST',
    token,
    body: {},
  });
}

/**
 * Authenticated + signed action-token accept/decline from a push notification.
 * Used only when ENABLE_PUSH_CONTACT_ACTIONS is on.
 */
export async function actOnContactRequestFromPush(input: {
  id: string;
  action: 'accept' | 'decline';
  actionToken: string;
}): Promise<{ request: ContactRequestRow }> {
  if (!ENABLE_PUSH_CONTACT_ACTIONS) {
    return Promise.reject(new Error('Push contact actions are not enabled.'));
  }
  const token = await providerToken();
  try {
    return await http(
      `${DIRECTORY}/providers/me/contact-requests/${encodeURIComponent(input.id)}/actions`,
      {
        method: 'POST',
        token,
        body: { action: input.action, action_token: input.actionToken },
      },
    );
  } catch (err) {
    if (err instanceof HttpError && (err.status === 404 || err.status === 501)) {
      // Graceful fallback to classic accept/decline when action-token route is not live.
      return input.action === 'accept'
        ? acceptContactRequest(input.id)
        : declineContactRequest(input.id);
    }
    throw err;
  }
}

export interface ContactActivityItem {
  id: string;
  event_type: string;
  created_at: string;
  request_id?: string | null;
  status?: string | null;
  expires_at?: string | null;
  provider: { full_name: string; id?: string } | null;
}

export async function fetchContactActivity(): Promise<{
  items: ContactActivityItem[];
  total: number;
}> {
  return http(`${DIRECTORY}/customers/me/contact-activity`, { query: { limit: 40 } });
}

/**
 * Customer contact-request detail with timeline + reveal-after-accept window.
 * Falls back to synthesizing detail from activity when the endpoint is missing.
 */
export async function fetchCustomerContactRequestDetail(
  requestId: string,
): Promise<CustomerContactRequestDetail> {
  if (!ENABLE_CONTACT_TIMELINE) {
    return synthesizeCustomerDetailFromActivity(requestId);
  }
  try {
    return await http(
      `${DIRECTORY}/customers/me/contact-requests/${encodeURIComponent(requestId)}`,
      {},
    );
  } catch (err) {
    if (err instanceof HttpError && (err.status === 404 || err.status === 501)) {
      return synthesizeCustomerDetailFromActivity(requestId);
    }
    throw err;
  }
}

async function synthesizeCustomerDetailFromActivity(
  requestId: string,
): Promise<CustomerContactRequestDetail> {
  const activity = await fetchContactActivity();
  const matches = activity.items.filter(
    (item) => item.request_id === requestId || item.id === requestId,
  );
  const latest = matches[0] ?? activity.items.find((i) => i.id === requestId);
  if (!latest) {
    return Promise.reject(new HttpError(404, 'Contact request not found', 'NOT_FOUND'));
  }
  const status = latest.status || latest.event_type || 'sent';
  return {
    request: {
      id: latest.request_id || latest.id,
      provider_id: latest.provider?.id || '',
      customer_id: '',
      service: '',
      general_area: null,
      preferred_time: null,
      status,
      counter_message: null,
      created_at: latest.created_at,
      expires_at: latest.expires_at ?? null,
      provider_name: latest.provider?.full_name ?? null,
    },
    timeline: matches
      .slice()
      .reverse()
      .map((m) => ({
        type: (m.event_type || 'sent') as ContactTimelineEvent['type'],
        at: m.created_at,
      })),
    reveal: null,
  };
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
