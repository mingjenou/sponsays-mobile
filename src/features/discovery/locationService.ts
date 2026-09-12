import * as Location from 'expo-location';

/** Credential-free demo geography only. Never use this as a live fallback. */
export const ADELAIDE_DEMO_LOCATION = {
  latitude: -34.9285,
  longitude: 138.6007,
} as const;

export interface DiscoveryLocation {
  latitude: number;
  longitude: number;
  source: 'device' | 'demo' | 'destination';
  label: string;
  message?: string;
}

export type DiscoveryLocationResult =
  | { status: 'success'; location: DiscoveryLocation }
  | { status: 'permission-denied' }
  | { status: 'unavailable' };

export const acquireDiscoveryLocation = async (): Promise<DiscoveryLocationResult> => {
  try {
    const existing = await Location.getForegroundPermissionsAsync();
    const permission = existing.granted ? existing : await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return { status: 'permission-denied' };

    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<never>((_resolve, reject) =>
        setTimeout(() => reject(new Error('Location request timed out.')), 8_000),
      ),
    ]);
    return {
      status: 'success',
      location: {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        source: 'device',
        label: 'Current location',
      },
    };
  } catch { return { status: 'unavailable' }; }
};

export const getDiscoveryLocation = async (): Promise<DiscoveryLocation | undefined> => {
  const result = await acquireDiscoveryLocation();
  return result.status === 'success' ? result.location : undefined;
};
