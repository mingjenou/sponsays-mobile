import type { DiscoveryContext } from './context';
import type { NearbyDiscoveryProfile, NearbyRequest } from './nearbyPlaces';
import type { DiscoveryProviderRequest } from './providerTypes';
import type { EventProviderRequest } from './ticketmaster';

interface ProviderRequestInput {
  context: DiscoveryContext;
  radiusMeters: number;
  maxCandidates: number;
  availabilityMinutes: number;
  nowWindowMinutes: number;
  nearbyProfile?: NearbyDiscoveryProfile;
}

export const buildDiscoveryProviderRequests = ({
  context,
  radiusMeters,
  maxCandidates,
  availabilityMinutes,
  nowWindowMinutes,
  nearbyProfile,
}: ProviderRequestInput): {
  nearby: NearbyRequest;
  places: DiscoveryProviderRequest;
  events: EventProviderRequest;
} => {
  const budget = context.filters?.budget ?? 'flexible';
  const partySize = context.filters?.partySize ?? 'any';
  return {
    nearby: {
      latitude: context.searchCenter.latitude,
      longitude: context.searchCenter.longitude,
      radiusMeters,
      maxCandidates,
      requireConfirmedOpenNow: context.temporalMode === 'NOW',
      ...(nearbyProfile ? { profile: nearbyProfile } : {}),
    },
    places: {
      query: context.query,
      latitude: context.searchCenter.latitude,
      longitude: context.searchCenter.longitude,
      radiusMeters,
      requestedDateTime: context.requestedDateTime,
      timeMode: context.temporalMode,
      budget,
      ...(partySize === 'any' ? {} : { partySize }),
      maxCandidates,
    },
    events: {
      query: context.query,
      latitude: context.searchCenter.latitude,
      longitude: context.searchCenter.longitude,
      radiusMeters,
      requestedDateTime: context.requestedDateTime,
      availabilityMinutes,
      destinationTimeZone: context.timeZone,
      timeMode: context.temporalMode,
      nowWindowMinutes,
      maxCandidates,
    },
  };
};
