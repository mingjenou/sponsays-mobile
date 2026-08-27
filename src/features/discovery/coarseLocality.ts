import type * as ExpoLocation from 'expo-location';

import type { DiscoveryContext } from './context';
import type { DiscoveryCoarseLocality } from './types';

const CACHE_DURATION_MS = 5 * 60_000;

interface LocalityCacheEntry {
  readonly coordinateKey: string;
  readonly expiresAt: number;
  readonly locality: DiscoveryCoarseLocality;
}

export interface CoarseLocalityDependencies {
  readonly getPermission: () => Promise<{ granted: boolean }>;
  readonly reverseGeocode: (
    coordinate: { latitude: number; longitude: number },
  ) => Promise<readonly ExpoLocation.LocationGeocodedAddress[]>;
  readonly now: () => number;
}

let currentLocalityCache: LocalityCacheEntry | undefined;

const normalizedText = (value: string | null | undefined): string | undefined => {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
};

const normalizedCountryCode = (value: string | null | undefined): string | undefined => {
  const normalized = value?.trim().toUpperCase();
  return normalized && /^[A-Z]{2}$/.test(normalized) ? normalized : undefined;
};

export const normalizeReverseGeocodedLocality = (
  address: Partial<Pick<ExpoLocation.LocationGeocodedAddress, 'city' | 'district' | 'subregion' | 'region' | 'country' | 'isoCountryCode'>>,
): DiscoveryCoarseLocality | undefined => {
  const localityLabel = normalizedText(address.city) ??
    normalizedText(address.district) ??
    normalizedText(address.subregion);
  if (!localityLabel || /^current location$/i.test(localityLabel)) return undefined;
  const regionLabel = normalizedText(address.region);
  const countryLabel = normalizedText(address.country);
  const countryCode = normalizedCountryCode(address.isoCountryCode);
  return {
    localityLabel,
    ...(regionLabel ? { regionLabel } : {}),
    ...(countryLabel ? { countryLabel } : {}),
    ...(countryCode ? { countryCode } : {}),
  };
};

const coordinateCacheKey = ({
  latitude,
  longitude,
}: DiscoveryContext['searchCenter']): string => `${latitude.toFixed(3)},${longitude.toFixed(3)}`;

const defaultDependencies: CoarseLocalityDependencies = {
  getPermission: async () => (await import('expo-location')).getForegroundPermissionsAsync(),
  reverseGeocode: async (coordinate) => (await import('expo-location')).reverseGeocodeAsync(coordinate),
  now: () => Date.now(),
};

/**
 * Resolves only coarse city/region/country data for an already-authorised CURRENT location.
 * The raw reverse-geocode response and exact coordinates are never persisted.
 */
export const resolveCurrentCoarseLocality = async (
  context: DiscoveryContext,
  dependencies: CoarseLocalityDependencies = defaultDependencies,
): Promise<DiscoveryCoarseLocality | undefined> => {
  if (context.locationMode !== 'CURRENT' || context.searchCenter.source !== 'device') return undefined;

  const coordinateKey = coordinateCacheKey(context.searchCenter);
  const now = dependencies.now();
  if (currentLocalityCache?.coordinateKey === coordinateKey && currentLocalityCache.expiresAt > now) {
    return currentLocalityCache.locality;
  }

  try {
    const permission = await dependencies.getPermission();
    if (!permission.granted) return undefined;
    const addresses = await dependencies.reverseGeocode({
      latitude: context.searchCenter.latitude,
      longitude: context.searchCenter.longitude,
    });
    const locality = addresses[0] ? normalizeReverseGeocodedLocality(addresses[0]) : undefined;
    if (!locality) return undefined;
    currentLocalityCache = {
      coordinateKey,
      expiresAt: now + CACHE_DURATION_MS,
      locality,
    };
    return locality;
  } catch {
    return undefined;
  }
};

/** Test-only reset for the transient, process-local cache. */
export const clearCurrentCoarseLocalityCache = (): void => {
  currentLocalityCache = undefined;
};
