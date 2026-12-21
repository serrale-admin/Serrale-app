import { CATS } from '../../../data/mock';
import { adaptCategory, adaptProvider, toProviderPage } from '../adapters';
import type { ApiProvider } from '../types';

/** A realistic live row — exactly the PUBLIC_FIELDS the backend returns (M-3). */
const LIVE_ROW: ApiProvider = {
  id: '318d4b90-0000-4000-8000-000000000001',
  full_name: 'Abenezer',
  phone: '+251985306704',
  whatsapp: null,
  category_slug: 'car-mechanics',
  area: 'Yeka',
  experience: '5',
  bio: null,
  photo_url: 'https://example.com/p.jpg',
  created_at: '2026-06-19T00:00:00Z',
};

describe('adaptProvider (honest M-3 mapping)', () => {
  it('never fabricates rating/review/verification/availability/past-work data', () => {
    const p = adaptProvider(LIVE_ROW);
    expect(p.rating).toBe(0);
    expect(p.reviewCount).toBe(0);
    expect(p.verified).toBe(false);
    expect(p.availableToday).toBe(false);
    expect(p.hasPastWork).toBe(false);
    // Being publicly listed IS the real admin-review signal.
    expect(p.adminReviewed).toBe(true);
  });

  it('maps the real row fields', () => {
    const p = adaptProvider(LIVE_ROW);
    expect(p.id).toBe(LIVE_ROW.id);
    expect(p.name).toBe('Abenezer');
    expect(p.categoryId).toBe('car-mechanics');
    expect(p.service).toBe('Car Mechanics'); // presentation label for the slug
    expect(p.area).toBe('Yeka');
    expect(p.exp).toBe(5); // parsed from experience string
    expect(p.phone).toBe('+251985306704');
    expect(p.imageUrl).toBe('https://example.com/p.jpg');
    expect(p.description).toBe('');
  });

  it('falls back gracefully for null/missing fields and unknown slugs', () => {
    const p = adaptProvider({ id: 'x', category_slug: 'brand-new-trade' });
    expect(p.name).toBe('Provider');
    expect(p.service).toBe('Brand New Trade'); // Title Case from slug
    expect(p.area).toBe('Addis Ababa');
    expect(p.exp).toBe(0);
  });

  it('rounds distance_km when present and never invents coordinates', () => {
    const p = adaptProvider({ ...LIVE_ROW, distance_km: 1.26 } as ApiProvider);
    expect(p.distanceKm).toBe(1.3);
    expect(p).not.toHaveProperty('latitude');
    expect(p).not.toHaveProperty('longitude');
  });

  it('uses whatsapp as the phone fallback and vice versa', () => {
    const waOnly = adaptProvider({ id: 'x', whatsapp: '+251900000001' });
    expect(waOnly.phone).toBe('+251900000001');
    const phoneOnly = adaptProvider({ id: 'y', phone: '+251900000002', whatsapp: null });
    expect(phoneOnly.whatsapp).toBe('+251900000002');
  });

  it('wires hasPastWork and approved past-work gallery from backend payload', () => {
    const withFlag = adaptProvider({ ...LIVE_ROW, has_past_work: true });
    expect(withFlag.hasPastWork).toBe(true);

    const withGallery = adaptProvider({
      ...LIVE_ROW,
      past_work: [
        { id: 'w1', url: 'https://example.com/work1.jpg', caption: 'Sink fix', sort_order: 1 },
        { id: 'w2', image_url: 'https://example.com/work2.jpg', caption: null, sort_order: 0 },
      ],
    });
    expect(withGallery.hasPastWork).toBe(true);
    expect(withGallery.pastWorkImages).toEqual([
      { id: 'w2', url: 'https://example.com/work2.jpg', caption: null, sortOrder: 0 },
      { id: 'w1', url: 'https://example.com/work1.jpg', caption: 'Sink fix', sortOrder: 1 },
    ]);
  });

  it('keeps hasPastWork false and gallery empty when backend flag/gallery are off', () => {
    const p = adaptProvider({ ...LIVE_ROW, has_past_work: false, past_work: [] });
    expect(p.hasPastWork).toBe(false);
    expect(p.pastWorkImages).toBeUndefined();
  });

  it('maps Outside Addis location fields without inventing coordinates', () => {
    const p = adaptProvider({
      ...LIVE_ROW,
      area: null,
      location_scope: 'outside_addis',
      region_slug: 'oromia',
      city_name: 'Adama',
    });
    expect(p.locationScope).toBe('outside_addis');
    expect(p.regionSlug).toBe('oromia');
    expect(p.cityName).toBe('Adama');
    expect(p.area).toBe('Adama');
    expect(p).not.toHaveProperty('latitude');
  });
});

describe('adaptCategory (graceful unknown-slug fallback)', () => {
  it('resolves known ontology slugs to local presentation metadata', () => {
    const plumbers = CATS.find((c) => c.id === 'plumbers')!;
    const c = adaptCategory('plumbers', 7);
    expect(c.id).toBe('plumbers');
    expect(c.name).toBe(plumbers.name);
    expect(c.am).toBe(plumbers.am);
    expect(c.count).toBe(7);
    expect(c.group).toBe(plumbers.group);
    expect(c.subs.length).toBeGreaterThan(0);
  });

  it('renders unknown backend slugs instead of hiding them', () => {
    const c = adaptCategory('solar-installers', 3);
    expect(c.id).toBe('solar-installers');
    expect(c.name).toBe('Solar Installers');
    expect(c.icon).toBe('ph-squares-four');
    expect(c.group).toBe('Services');
    expect(c.count).toBe(3);
  });
});

describe('toProviderPage (limit/offset envelope — M-5)', () => {
  const rows = (n: number): ApiProvider[] =>
    Array.from({ length: n }, (_, i) => ({ ...LIVE_ROW, id: `row-${i}` }));

  it('computes hasMore from the backend total/limit/offset', () => {
    const page0 = toProviderPage({ providers: rows(20), total: 23, limit: 20, offset: 0 }, 0);
    expect(page0.items).toHaveLength(20);
    expect(page0.total).toBe(23);
    expect(page0.hasMore).toBe(true);

    const page1 = toProviderPage({ providers: rows(3), total: 23, limit: 20, offset: 20 }, 1);
    expect(page1.items).toHaveLength(3);
    expect(page1.hasMore).toBe(false);
  });

  it('handles a bare array payload', () => {
    const page = toProviderPage(rows(2), 0);
    expect(page.items).toHaveLength(2);
    expect(page.total).toBe(2);
    expect(page.hasMore).toBe(false);
  });

  it('tolerates alias envelopes (items/results/data)', () => {
    expect(toProviderPage({ items: rows(1), total: 1 }, 0).items).toHaveLength(1);
    expect(toProviderPage({ results: rows(1), total: 1 }, 0).items).toHaveLength(1);
    expect(toProviderPage({ data: rows(1), total: 1 }, 0).items).toHaveLength(1);
  });
});
