import type { DiscoveryLocation } from './locationService';
import type { DiscoveryLocationSelection } from './types';
import { isValidIanaTimeZone } from './zonedWhen';

export type DiscoverySearchMode = 'current' | 'destination' | 'map_viewport';
export type DiscoverySearchCenterSource = 'device' | 'labelled_demo_fallback' | 'destination' | 'map_viewport';

export interface DiscoverySearchContext {
  mode: DiscoverySearchMode;
  latitude: number;
  longitude: number;
  label: string;
  timeZone: string;
  source: DiscoverySearchCenterSource;
  placeId?: string;
  message?: string;
}

interface CurrentLocationDependencies {
  getCurrentLocation: () => Promise<DiscoveryLocation>;
  resolveCurrentTimeZone: (location: DiscoveryLocation) => Promise<string | undefined>;
}

export const isValidGlobalCoordinates = (latitude: number, longitude: number): boolean =>
  Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 &&
  Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;

export const resolveDiscoverySearchContext = async (
  selection: DiscoveryLocationSelection,
  dependencies: CurrentLocationDependencies,
): Promise<DiscoverySearchContext | undefined> => {
  if (selection.mode === 'destination') {
    if (!isValidGlobalCoordinates(selection.latitude, selection.longitude) || !isValidIanaTimeZone(selection.timeZone)) {
      return undefined;
    }
    return {
      mode: 'destination',
      latitude: selection.latitude,
      longitude: selection.longitude,
      label: selection.label,
      timeZone: selection.timeZone,
      source: 'destination',
      placeId: selection.placeId,
    };
  }

  const current = await dependencies.getCurrentLocation();
  if (!isValidGlobalCoordinates(current.latitude, current.longitude)) return undefined;
  const timeZone = await dependencies.resolveCurrentTimeZone(current);
  if (!isValidIanaTimeZone(timeZone)) return undefined;
  return {
    mode: 'current',
    latitude: current.latitude,
    longitude: current.longitude,
    label: current.label,
    timeZone,
    source: current.source === 'device' ? 'device' : 'labelled_demo_fallback',
    ...(current.message ? { message: current.message } : {}),
  };
};

export const createMapViewportSearchContext = (
  latitude: number,
  longitude: number,
  timeZone: string,
): DiscoverySearchContext | undefined =>
  isValidGlobalCoordinates(latitude, longitude) && isValidIanaTimeZone(timeZone)
    ? {
        mode: 'map_viewport',
        latitude,
        longitude,
        label: 'Map viewport',
        timeZone,
        source: 'map_viewport',
      }
    : undefined;

export const selectMapViewportTimeZone = ({
  serverTimeZone,
  matchesPhysicalCenter,
  deviceTimeZone,
  labelledFallbackTimeZone,
}: {
  serverTimeZone?: string;
  matchesPhysicalCenter: boolean;
  deviceTimeZone?: string;
  labelledFallbackTimeZone?: string;
}): string | undefined => {
  if (isValidIanaTimeZone(serverTimeZone)) return serverTimeZone;
  if (matchesPhysicalCenter && isValidIanaTimeZone(deviceTimeZone)) return deviceTimeZone;
  return isValidIanaTimeZone(labelledFallbackTimeZone) ? labelledFallbackTimeZone : undefined;
};

export const getIdleDiscoveryLocationLabel = (
  selection: DiscoveryLocationSelection,
  signedIn: boolean,
): string => selection.mode === 'destination'
  ? selection.label.split(',')[0] ?? selection.label
  : signedIn ? 'Location used when you SponSay' : 'Adelaide · Demo';
