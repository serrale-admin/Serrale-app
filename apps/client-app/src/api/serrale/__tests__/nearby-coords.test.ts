import { http } from '../../../lib/http';
import { getNearbyByCoords } from '../contact';

jest.mock('../../../lib/http', () => ({
  http: jest.fn(),
}));

const mockHttp = http as jest.MockedFunction<typeof http>;

describe('getNearbyByCoords', () => {
  beforeEach(() => {
    mockHttp.mockReset();
  });

  it('POSTs body coords (never query string) and surfaces nearby/fallback meta', async () => {
    mockHttp.mockResolvedValue({
      providers: [
        {
          id: 'p1',
          full_name: 'Abebe',
          category_slug: 'plumbers',
          area: 'Bole',
          // Public strip should already have removed these; assert adapter tolerance.
          phone: undefined,
        },
      ],
      total: 1,
      nearby: false,
      fallback: 'area',
    } as never);

    const result = await getNearbyByCoords({ lat: 9.01, lng: 38.76, radiusKm: 10, limit: 5 });

    expect(mockHttp).toHaveBeenCalledWith(
      '/public-directory/nearby',
      expect.objectContaining({
        method: 'POST',
        body: expect.objectContaining({
          lat: 9.01,
          lng: 38.76,
          radius_km: 10,
          limit: 5,
        }),
      }),
    );
    const call = mockHttp.mock.calls[0][1] as { query?: unknown };
    expect(call?.query).toBeUndefined();
    expect(result.nearby).toBe(false);
    expect(result.fallback).toBe('area');
    expect(result.items[0]?.name).toBe('Abebe');
    expect(result.items[0]?.phone).toBe('');
  });
});
