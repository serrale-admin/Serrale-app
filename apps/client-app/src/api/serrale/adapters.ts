import { CATS } from '../../data/mock';
import type { Category, Provider } from '../../types';
import { Page, PAGE_SIZE } from '../shared';
import type { ApiProvider } from './types';

/**
 * Local presentation metadata (Phosphor icon, group, sub-services, Amharic name,
 * default count) keyed by the backend ontology slug. The backend supplies only
 * counts (GET /categories) and `category_slug` (on providers); the app supplies
 * its own iconography/grouping/labels. Unknown slugs fall back gracefully.
 */
const PRESENTATION = new Map<string, { name: string; am: string; icon: string; group: string; subs: string[] }>();
for (const c of CATS) {
  const meta = { name: c.name, am: c.am, icon: c.icon, group: c.group, subs: c.subs };
  PRESENTATION.set(c.id, meta);
  PRESENTATION.set(c.name.toLowerCase(), meta);
}

/** Presentation metadata for a slug, or undefined when the slug is unknown. */
export function presentationForSlug(slug?: string): { name: string; am: string; icon: string; group: string; subs: string[] } | undefined {
  return slug ? PRESENTATION.get(slug.toLowerCase()) : undefined;
}

/**
 * Builds a presentation `Category` for a backend ontology slug + its live count.
 * Unknown slugs (present in the DB but not in the local ontology snapshot) still
 * render — a Title-Cased name derived from the slug, a neutral icon, and the
 * "Services" group — so a backend that adds a slug never breaks the UI.
 */
export function adaptCategory(slug: string, count: number): Category {
  const pres = presentationForSlug(slug);
  return {
    id: slug,
    name: pres?.name || titleFromSlug(slug),
    am: pres?.am || pres?.name || titleFromSlug(slug),
    icon: pres?.icon || 'ph-squares-four',
    count,
    group: pres?.group || 'Services',
    subs: pres?.subs || [],
  };
}

function titleFromSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function adaptPastWorkImages(api: ApiProvider): Provider['pastWorkImages'] {
  const rows = api.past_work || api.work_images || [];
  if (!Array.isArray(rows) || rows.length === 0) return undefined;
  const images = rows
    .map((row) => {
      const url = (row.url || row.image_url || '').trim();
      if (!row?.id || !url) return null;
      return {
        id: String(row.id),
        url,
        caption: row.caption ?? null,
        sortOrder: typeof row.sort_order === 'number' ? row.sort_order : undefined,
      };
    })
    .filter((row): row is NonNullable<typeof row> => !!row)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  return images.length ? images : undefined;
}

/**
 * Adapts the REAL public provider row into the app `Provider`. Fields the
 * backend does not expose (verified, availableToday, price) are NOT fabricated
 * (contract matrix M-3):
 *   - rating/reviewCount come from avg_rating/review_count when present; else 0
 *     so the UI hides rating chrome when count is 0,
 *   - verified/availableToday default to false,
 *   - hasPastWork comes from has_past_work or approved past_work[] when present,
 *   - price defaults to 'Standard' (a neutral label, never shown as a real tier),
 *   - `adminReviewed` is true because appearing in the public list already means
 *     the provider passed admin review server-side (that IS a real signal).
 */
export function adaptProvider(api: ApiProvider): Provider {
  const experience = Number.parseInt(String(api.experience || '').replace(/[^0-9]/g, ''), 10) || 0;
  const service = presentationForSlug(api.category_slug || undefined)?.name
    || (api.category_slug ? titleFromSlug(api.category_slug) : 'Service');

  const reviewCount = Number(api.review_count || 0);
  const avg = api.avg_rating != null ? Number(api.avg_rating) : 0;
  const rating = reviewCount > 0 && Number.isFinite(avg) && avg > 0 ? avg : 0;
  const pastWorkImages = adaptPastWorkImages(api);
  const hasPastWork =
    api.has_past_work === true || (pastWorkImages != null && pastWorkImages.length > 0);

  const locationScope =
    api.location_scope === 'outside_addis' || api.location_scope === 'addis_ababa'
      ? api.location_scope
      : undefined;

  return {
    id: api.id,
    name: api.full_name || 'Provider',
    service,
    categoryId: api.category_slug || '',
    rating,
    reviewCount,
    area: api.area || (locationScope === 'outside_addis' ? api.city_name || api.region_slug || 'Ethiopia' : 'Addis Ababa'),
    verified: false,
    adminReviewed: true,
    availableToday: false,
    hasPastWork,
    exp: experience,
    price: 'Standard',
    description: api.bio || '',
    // Public DTOs omit phone/WhatsApp under contact privacy — never crash on absence.
    phone: api.phone || api.whatsapp || '',
    whatsapp: api.whatsapp || api.phone || undefined,
    imageUrl: api.photo_url || undefined,
    providerType: api.provider_type || undefined,
    engagementTypes: api.engagement_types || undefined,
    // Public payloads never include raw lat/lng — only rounded distance_km.
    distanceKm:
      api.distance_km != null && Number.isFinite(Number(api.distance_km))
        ? Math.round(Number(api.distance_km) * 10) / 10
        : undefined,
    locationScope,
    regionSlug: api.region_slug || undefined,
    cityName: api.city_name || undefined,
    pastWorkImages,
  };
}

/**
 * Normalizes the `{ providers, total, limit, offset }` list envelope (or a bare
 * array) into a `Page<Provider>`. `hasMore` is computed from the backend's real
 * `total`/`offset`/`limit` so it stays correct even though the app's logical
 * "page" maps to a limit/offset window server-side (contract matrix M-5).
 */
export function toProviderPage(payload: ApiProvider[] | import('./types').ApiListPayload<ApiProvider>, page: number): Page<Provider> {
  const isArray = Array.isArray(payload);
  const rows = isArray ? payload : payload.providers || payload.items || payload.results || payload.data || [];
  const items = rows.map(adaptProvider);
  const total = isArray ? rows.length : payload.total ?? payload.count ?? rows.length;
  const limit = !isArray && typeof payload.limit === 'number' ? payload.limit : PAGE_SIZE;
  const offset = !isArray && typeof payload.offset === 'number' ? payload.offset : page * PAGE_SIZE;
  const hasMore = offset + rows.length < total;
  const applied = !isArray && payload.appliedArea && payload.appliedArea.name
    ? {
        slug: payload.appliedArea.slug || payload.appliedArea.name.toLowerCase().replace(/\s+/g, '-'),
        name: payload.appliedArea.name,
        name_am: payload.appliedArea.name_am,
      }
    : undefined;
  return {
    items,
    page,
    pageSize: limit,
    total,
    hasMore,
    appliedArea: applied ?? null,
    residualQuery: !isArray ? payload.residualQuery : undefined,
  };
}
