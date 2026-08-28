import type { DiscoveryLocation, DiscoveryLocationResult } from './locationService';

export type AroundMeLocationRetryStatus =
  | 'success'
  | 'permission-denied'
  | 'unavailable'
  | 'busy'
  | 'stale';

export interface AroundMeLocationRetryCallbacks {
  isCurrent: () => boolean;
  onStarted: () => void;
  onFailure: (status: 'permission-denied' | 'unavailable') => void;
  onSuccess: (location: DiscoveryLocation) => Promise<void> | void;
}

export interface AroundMeLocationRetryController {
  retry: (callbacks: AroundMeLocationRetryCallbacks) => Promise<AroundMeLocationRetryStatus>;
  isInFlight: () => boolean;
  waitUntilIdle: () => Promise<void>;
}

export const createAroundMeLocationRetryController = (
  acquireLocation: () => Promise<DiscoveryLocationResult>,
): AroundMeLocationRetryController => {
  let inFlight = false;
  let idleResolvers: (() => void)[] = [];

  return {
    isInFlight: () => inFlight,
    waitUntilIdle: () => inFlight
      ? new Promise<void>((resolve) => { idleResolvers.push(resolve); })
      : Promise.resolve(),
    retry: async (callbacks) => {
      if (inFlight) return 'busy';
      inFlight = true;
      try {
        callbacks.onStarted();
        const result = await acquireLocation();
        if (!callbacks.isCurrent()) return 'stale';
        if (result.status !== 'success') {
          callbacks.onFailure(result.status);
          return result.status;
        }
        await callbacks.onSuccess(result.location);
        if (!callbacks.isCurrent()) return 'stale';
        return 'success';
      } catch {
        if (!callbacks.isCurrent()) return 'stale';
        callbacks.onFailure('unavailable');
        return 'unavailable';
      } finally {
        inFlight = false;
        const resolvers = idleResolvers;
        idleResolvers = [];
        resolvers.forEach((resolve) => resolve());
      }
    },
  };
};
