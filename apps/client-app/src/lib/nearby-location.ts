import * as Location from 'expo-location';

export type NearbyPermission = 'granted' | 'denied' | 'unavailable';

/**
 * Foreground-only GPS for Near me. Never requested until the user taps.
 * Returns null coords on denial/timeout so callers can fall back to area browse.
 */
export async function requestNearbyCoords(): Promise<{
  permission: NearbyPermission;
  coords: { lat: number; lng: number } | null;
}> {
  try {
    const current = await Location.getForegroundPermissionsAsync();
    let status = current.status;
    if (status !== 'granted') {
      const asked = await Location.requestForegroundPermissionsAsync();
      status = asked.status;
    }
    if (status !== 'granted') {
      return { permission: 'denied', coords: null };
    }
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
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
