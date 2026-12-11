import * as Location from 'expo-location';
import { NEARBY_GPS_TIMEOUT_MS, requestNearbyCoords } from '../nearby-location';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

describe('requestNearbyCoords', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  it('returns denied without requesting a fix when permission is denied', async () => {
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });

    await expect(requestNearbyCoords()).resolves.toEqual({ permission: 'denied', coords: null });
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('returns coords when permission granted and GPS resolves', async () => {
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
    (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
      coords: { latitude: 9.01, longitude: 38.76 },
    });

    await expect(requestNearbyCoords()).resolves.toEqual({
      permission: 'granted',
      coords: { lat: 9.01, lng: 38.76 },
    });
  });

  it(`times out around ${NEARBY_GPS_TIMEOUT_MS}ms and reports unavailable (no stuck spinner)`, async () => {
    jest.useFakeTimers();
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
    (Location.getCurrentPositionAsync as jest.Mock).mockImplementation(
      () => new Promise(() => {}),
    );

    const pending = requestNearbyCoords();
    await jest.advanceTimersByTimeAsync(NEARBY_GPS_TIMEOUT_MS + 50);
    await expect(pending).resolves.toEqual({ permission: 'unavailable', coords: null });
  });
});
