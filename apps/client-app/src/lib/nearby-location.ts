import * as Location from 'expo-location';

export type NearbyPermission = 'granted' | 'denied' | 'unavailable';

/** Match Basic web `useNearMe` geolocation timeout (~12s). */
export const NEARBY_GPS_TIMEOUT_MS = 12_000;

function withTimeout<T>(promise: Promise<T>, ms: number, label = 'timeout'): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(label)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Foreground-only GPS for Near me. Never requested until the user taps.
 * Returns null coords on denial/timeout so callers can fall back to area browse.
 * Always settles within ~12s so UI spinners cannot stick.
 */
export async function requestNearbyCoords(): Promise<{
  permission: NearbyPermission;
  coords: { lat: number; lng: number } | null;
}> {
  try {
    const current = await withTimeout(
      Location.getForegroundPermissionsAsync(),
      NEARBY_GPS_TIMEOUT_MS,
      'permission-timeout',
    );
    let status = current.status;
    if (status !== 'granted') {
      const asked = await withTimeout(
        Location.requestForegroundPermissionsAsync(),
        NEARBY_GPS_TIMEOUT_MS,
        'permission-timeout',
      );
      status = asked.status;
    }
    if (status !== 'granted') {
      return { permission: 'denied', coords: null };
    }
    const position = await withTimeout(
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }),
      NEARBY_GPS_TIMEOUT_MS,
      'gps-timeout',
    );
    return {
      permission: 'granted',
      coords: {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      },
    };
  } catch {
    return { permission: 'unavailable', coords: null };
  }
}
