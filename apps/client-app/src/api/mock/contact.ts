import type {
  ContactActivityItem,
  ContactRequestPayload,
  ContactRequestRow,
  CustomerContactRequestDetail,
  NearbyByCoordsResult,
} from '../serrale/contact';

const mockInbox: ContactRequestRow[] = [
  {
    id: 'mock-cr-pending-1',
    provider_id: 'mock-provider',
    customer_id: 'mock-customer',
    service: 'Plumbing',
    general_area: 'Bole',
    preferred_time: 'Morning',
    status: 'pending',
    counter_message: null,
    created_at: new Date(Date.now() - 3_600_000).toISOString(),
    expires_at: new Date(Date.now() + 45 * 3_600_000).toISOString(),
    customer_display_name: 'Abebe T.',
    customer_verified: true,
  },
];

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
      expires_at: new Date(Date.now() + 48 * 3_600_000).toISOString(),
    },
  };
}

export async function fetchProviderContactInbox(options?: {
  status?: string;
  requestId?: string;
}): Promise<{ requests: ContactRequestRow[]; total: number }> {
  let requests = mockInbox.filter((r) =>
    options?.status && options.status !== 'pending' ? r.status === options.status : r.status === 'pending',
  );
  if (options?.requestId) {
    requests = mockInbox.filter((r) => r.id === options.requestId);
  }
  return { requests, total: requests.length };
}

export async function fetchProviderContactRequest(
  id: string,
): Promise<{ request: ContactRequestRow }> {
  const found = mockInbox.find((r) => r.id === id);
  if (!found) {
    return {
      request: {
        id,
        provider_id: 'mock',
        customer_id: 'mock-customer',
        service: 'Mock',
        general_area: null,
        preferred_time: null,
        status: 'expired',
        counter_message: null,
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() - 60_000).toISOString(),
        action_blocked_reason: 'expired',
      },
    };
  }
  return { request: found };
}

export async function acceptContactRequest(id: string): Promise<{ request: ContactRequestRow }> {
  const row = mockInbox.find((r) => r.id === id);
  const request: ContactRequestRow = {
    ...(row || {
      id,
      provider_id: 'mock',
      customer_id: 'mock-customer',
      service: 'Mock',
      general_area: null,
      preferred_time: null,
      counter_message: null,
      created_at: new Date().toISOString(),
    }),
    status: 'accepted',
    updated_at: new Date().toISOString(),
  };
  return { request };
}

export async function declineContactRequest(id: string): Promise<{ request: ContactRequestRow }> {
  const { request } = await acceptContactRequest(id);
  return { request: { ...request, status: 'declined' } };
}

export async function actOnContactRequestFromPush(input: {
  id: string;
  action: 'accept' | 'decline';
  actionToken: string;
}): Promise<{ request: ContactRequestRow }> {
  if (!input.actionToken) {
    return Promise.reject(new Error('Missing action token'));
  }
  return input.action === 'accept'
    ? acceptContactRequest(input.id)
    : declineContactRequest(input.id);
}

export async function fetchContactActivity(): Promise<{
  items: ContactActivityItem[];
  total: number;
}> {
  const now = Date.now();
  return {
    items: [
      {
        id: 'mock-activity-1',
        request_id: 'mock-cr-customer-1',
        event_type: 'provider_notified',
        status: 'provider_notified',
        created_at: new Date(now - 2_000_000).toISOString(),
        expires_at: new Date(now + 40 * 3_600_000).toISOString(),
        provider: { full_name: 'Sara Plumbing', id: 'mock-provider' },
      },
      {
        id: 'mock-activity-0',
        request_id: 'mock-cr-customer-1',
        event_type: 'sent',
        status: 'sent',
        created_at: new Date(now - 3_600_000).toISOString(),
        expires_at: new Date(now + 40 * 3_600_000).toISOString(),
        provider: { full_name: 'Sara Plumbing', id: 'mock-provider' },
      },
    ],
    total: 2,
  };
}

export async function fetchCustomerContactRequestDetail(
  requestId: string,
): Promise<CustomerContactRequestDetail> {
  const accepted = requestId.includes('accepted');
  const expired = requestId.includes('expired');
  const now = Date.now();
  const created = new Date(now - 3_600_000).toISOString();
  const status = expired ? 'expired' : accepted ? 'accepted' : 'provider_notified';
  return {
    request: {
      id: requestId,
      provider_id: 'mock-provider',
      customer_id: 'mock-customer',
      service: 'Plumbing',
      general_area: 'Bole',
      preferred_time: 'Morning',
      status,
      counter_message: null,
      created_at: created,
      updated_at: new Date(now - 600_000).toISOString(),
      expires_at: expired
        ? new Date(now - 60_000).toISOString()
        : new Date(now + 40 * 3_600_000).toISOString(),
      provider_name: 'Sara Plumbing',
      customer_verified: true,
    },
    timeline: [
      { type: 'sent', at: created },
      { type: 'provider_notified', at: new Date(now - 2_000_000).toISOString() },
      ...(accepted
        ? [{ type: 'accepted' as const, at: new Date(now - 600_000).toISOString() }]
        : []),
      ...(expired
        ? [{ type: 'expired' as const, at: new Date(now - 60_000).toISOString() }]
        : []),
    ],
    reveal: accepted
      ? {
          available: true,
          expires_at: new Date(now + 72 * 3_600_000).toISOString(),
          phone: '+251911000000',
          whatsapp: '+251911000000',
        }
      : { available: false, reason: expired ? 'expired' : 'awaiting_accept' },
  };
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
