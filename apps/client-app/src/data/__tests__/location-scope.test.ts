import {
  ETHIOPIA_REGIONS,
  OUTSIDE_ADDIS,
  resolveLocationQuery,
} from '../mock';
import { migratePersistedState } from '../../store/appStore';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

describe('Outside Addis location helpers', () => {
  it('lists the 13 regional states + Dire Dawa', () => {
    expect(ETHIOPIA_REGIONS).toHaveLength(13);
    expect(ETHIOPIA_REGIONS.map((r) => r.slug)).toEqual([
      'afar',
      'amhara',
      'benishangul-gumuz',
      'central-ethiopia',
      'dire-dawa',
      'gambela',
      'harari',
      'oromia',
      'sidama',
      'somali',
      'south-ethiopia',
      'south-west-ethiopia-peoples',
      'tigray',
    ]);
  });

  it('defaults browse to Addis and keeps Outside scoped', () => {
    expect(resolveLocationQuery({ area: 'Bole' })).toEqual({
      location_scope: 'addis_ababa',
      area: 'Bole',
    });
    expect(resolveLocationQuery({ area: 'Addis Ababa' })).toEqual({
      location_scope: 'addis_ababa',
    });
    expect(
      resolveLocationQuery({
        locationScope: 'outside_addis',
        regionSlug: 'oromia',
        cityName: 'Adama',
      }),
    ).toEqual({
      location_scope: 'outside_addis',
      region_slug: 'oromia',
      city_name: 'Adama',
    });
  });

  it('migrates persisted region labels to outside_addis scope (v3 → v4)', () => {
    const migrated = migratePersistedState({ area: 'Oromia', lang: 'en' }, 3) as Record<string, unknown>;
    expect(migrated.locationScope).toBe('outside_addis');
    expect(migrated.regionSlug).toBe('oromia');
    expect(migrated.area).toBe('Oromia');
  });

  it('resets unknown area labels to Addis default on migrate', () => {
    const migrated = migratePersistedState({ area: 'Unknown Suburb', lang: 'en' }, 3) as Record<
      string,
      unknown
    >;
    expect(migrated.area).toBe('Addis Ababa');
    expect(migrated.locationScope).toBe('addis_ababa');
  });

  it('keeps Outside Addis sentinel as outside scope', () => {
    const migrated = migratePersistedState({ area: OUTSIDE_ADDIS, lang: 'en' }, 3) as Record<
      string,
      unknown
    >;
    expect(migrated.locationScope).toBe('outside_addis');
  });
});
