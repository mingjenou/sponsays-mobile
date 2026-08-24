import type { DiscoveryLocationSelection } from './types';
import { getValidatedDeviceTimeZone, isValidIanaTimeZone } from './zonedWhen';

export interface DiscoveryTimeZoneResolution {
  timeZone: string;
  source: 'server' | 'device' | 'destination';
}

export const selectDiscoveryTimeZone = (
  location: DiscoveryLocationSelection,
  serverTimeZone?: string,
  deviceTimeZone?: string,
): DiscoveryTimeZoneResolution | undefined => {
  if (location.mode === 'destination') {
    return isValidIanaTimeZone(location.timeZone)
      ? { timeZone: location.timeZone, source: 'destination' }
      : undefined;
  }
  if (isValidIanaTimeZone(serverTimeZone)) return { timeZone: serverTimeZone, source: 'server' };
  if (isValidIanaTimeZone(deviceTimeZone)) return { timeZone: deviceTimeZone, source: 'device' };
  return undefined;
};

interface CurrentLocationTimeZoneDependencies {
  resolveServerTimeZone: (latitude: number, longitude: number) => Promise<string | undefined>;
  resolveDeviceTimeZone?: typeof getValidatedDeviceTimeZone;
}

export const resolveCurrentLocationTimeZone = async (
  latitude: number,
  longitude: number,
  dependencies: CurrentLocationTimeZoneDependencies,
): Promise<DiscoveryTimeZoneResolution | undefined> => {
  let serverTimeZone: string | undefined;
  try {
    serverTimeZone = await dependencies.resolveServerTimeZone(latitude, longitude);
  } catch {
    serverTimeZone = undefined;
  }
  if (isValidIanaTimeZone(serverTimeZone)) return { timeZone: serverTimeZone, source: 'server' };
  let deviceTimeZone: string | undefined;
  try {
    deviceTimeZone = (dependencies.resolveDeviceTimeZone ?? getValidatedDeviceTimeZone)();
  } catch {
    deviceTimeZone = undefined;
  }
  return selectDiscoveryTimeZone(
    { mode: 'current', label: 'Current location', timeZone: 'UTC' },
    undefined,
    deviceTimeZone,
  );
};
