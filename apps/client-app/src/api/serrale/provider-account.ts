import { DIRECTORY } from '../../lib/env';
import { http, HttpError, NetworkError } from '../../lib/http';
import { providerSession } from '../../lib/provider-session';
import type { ApiProviderAccount, ApiWorkImage, ApiLocationScope } from './types';

async function providerToken(): Promise<string> {
  const record = await providerSession.read();
  if (!record?.sessionToken) {
    return Promise.reject(new Error('Provider session not found. Log in again.'));
  }
  return record.sessionToken;
}

/** GET /providers/me — live provider listing (requires provider JWT). */
export async function fetchProviderMe(): Promise<ApiProviderAccount> {
  const token = await providerToken();
  const data = await http<{ provider: ApiProviderAccount }>(`${DIRECTORY}/providers/me`, { token });
  if (!data?.provider) {
    return Promise.reject(new Error('Provider profile unavailable.'));
  }
  return data.provider;
}

export interface ProviderProfilePatch {
  fullName?: string;
  area?: string;
  whatsappNumber?: string;
  experience?: string;
  description?: string;
  categorySlug?: string;
  providerType?: 'individual' | 'business';
  engagementTypes?: ('temporary' | 'permanent')[];
  locationScope?: ApiLocationScope;
  regionSlug?: string | null;
  cityName?: string | null;
}

/** PATCH /providers/me — update listing details (provider JWT). */
export async function updateProviderProfile(patch: ProviderProfilePatch): Promise<ApiProviderAccount> {
  const token = await providerToken();
  const body: Record<string, unknown> = { ...patch };
  if (patch.locationScope) body.location_scope = patch.locationScope;
  if (patch.regionSlug !== undefined) body.region_slug = patch.regionSlug;
  if (patch.cityName !== undefined) body.city_name = patch.cityName;
  delete body.locationScope;
  delete body.regionSlug;
  delete body.cityName;

  const data = await http<{ provider: ApiProviderAccount }>(`${DIRECTORY}/providers/me`, {
    method: 'PATCH',
    token,
    body,
  });
  if (!data?.provider) {
    return Promise.reject(new Error('Could not save your provider profile.'));
  }
  return data.provider;
}

/** POST /providers/me/photo — cover/profile photo (data-URL or raw base64). */
export async function uploadProviderPhoto(
  imageBase64: string,
  contentType: string,
): Promise<ApiProviderAccount> {
  const token = await providerToken();
  const data = await http<{ provider: ApiProviderAccount }>(`${DIRECTORY}/providers/me/photo`, {
    method: 'POST',
    token,
    body: { imageBase64, contentType },
    timeoutMs: 30_000,
  });
  if (!data?.provider) {
    return Promise.reject(new Error('Could not upload the photo.'));
  }
  return data.provider;
}

/** DELETE /providers/me/photo */
export async function deleteProviderPhoto(): Promise<ApiProviderAccount> {
  const token = await providerToken();
  const data = await http<{ provider: ApiProviderAccount }>(`${DIRECTORY}/providers/me/photo`, {
    method: 'DELETE',
    token,
  });
  if (!data?.provider) {
    return Promise.reject(new Error('Could not remove the photo.'));
  }
  return data.provider;
}

function unwrapWorkImages(payload: unknown): ApiWorkImage[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload as ApiWorkImage[];
  const obj = payload as { images?: ApiWorkImage[]; work_images?: ApiWorkImage[]; items?: ApiWorkImage[] };
  return obj.images || obj.work_images || obj.items || [];
}

/**
 * GET /providers/me/work-images — owner gallery (all statuses). Soft-fails to []
 * when the backend endpoint is not deployed yet (404/501).
 */
export async function fetchMyWorkImages(): Promise<ApiWorkImage[]> {
  const token = await providerToken();
  try {
    const data = await http<{ images?: ApiWorkImage[]; work_images?: ApiWorkImage[] } | ApiWorkImage[]>(
      `${DIRECTORY}/providers/me/work-images`,
      { token },
    );
    return unwrapWorkImages(data);
  } catch (err) {
    if (err instanceof HttpError && (err.status === 404 || err.status === 501)) return [];
    if (err instanceof NetworkError) throw err;
    throw err;
  }
}

export interface UploadWorkImageInput {
  imageBase64: string;
  contentType: string;
  caption?: string | null;
  sortOrder?: number;
  idempotencyKey: string;
}

/** POST /providers/me/work-images — requires Idempotency-Key. */
export async function uploadWorkImage(input: UploadWorkImageInput): Promise<ApiWorkImage> {
  const token = await providerToken();
  const data = await http<{ image?: ApiWorkImage; work_image?: ApiWorkImage }>(
    `${DIRECTORY}/providers/me/work-images`,
    {
      method: 'POST',
      token,
      body: {
        imageBase64: input.imageBase64,
        contentType: input.contentType,
        caption: input.caption ?? undefined,
        sort_order: input.sortOrder,
      },
      headers: { 'Idempotency-Key': input.idempotencyKey.slice(0, 128) },
      timeoutMs: 30_000,
    },
  );
  const image = data?.image || data?.work_image;
  if (!image?.id) {
    return Promise.reject(new Error('Could not upload the work image.'));
  }
  return image;
}

/** PATCH /providers/me/work-images/:id — caption and/or sort_order. */
export async function updateWorkImage(
  id: string,
  patch: { caption?: string | null; sortOrder?: number },
): Promise<ApiWorkImage> {
  const token = await providerToken();
  const data = await http<{ image?: ApiWorkImage; work_image?: ApiWorkImage }>(
    `${DIRECTORY}/providers/me/work-images/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      token,
      body: {
        caption: patch.caption,
        sort_order: patch.sortOrder,
      },
    },
  );
  const image = data?.image || data?.work_image;
  if (!image?.id) {
    return Promise.reject(new Error('Could not update the work image.'));
  }
  return image;
}

/** DELETE /providers/me/work-images/:id */
export async function deleteWorkImage(id: string): Promise<void> {
  const token = await providerToken();
  await http(`${DIRECTORY}/providers/me/work-images/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
    allowEmptyResponse: true,
  });
}

/** PUT /providers/me/work-images/order — ordered list of image ids. */
export async function reorderWorkImages(orderedIds: string[]): Promise<ApiWorkImage[]> {
  const token = await providerToken();
  const data = await http<{ images?: ApiWorkImage[]; work_images?: ApiWorkImage[] } | ApiWorkImage[]>(
    `${DIRECTORY}/providers/me/work-images/order`,
    {
      method: 'PUT',
      token,
      body: { ordered_ids: orderedIds },
    },
  );
  return unwrapWorkImages(data);
}
