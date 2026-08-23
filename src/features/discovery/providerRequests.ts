import type { DiscoverySearchContext } from './destination';
import type { NearbyRequest } from './nearbyPlaces';
import type { DiscoveryProviderRequest } from './providerTypes';
import type { EventProviderRequest } from './ticketmaster';
import type { DiscoveryFilters } from './types';

interface ProviderRequestInput {
  searchContext: DiscoverySearchContext;
  query: string;
  filters: DiscoveryFilters;
  radiusMeters: number;
  maxCandidates: number;
  availabilityMinutes: number;
  nowWindowMinutes: number;
}

export const buildDiscoveryProviderRequests = ({
  searchContext,
  query,
  filters,
  radiusMeters,
  maxCandidates,
  availabilityMinutes,
  nowWindowMinutes,
}: ProviderRequestInput): {
  nearby: NearbyRequest;
  places: DiscoveryProviderRequest;
  events: EventProviderRequest;
} => ({
  nearby: {
    latitude: searchContext.latitude,
    longitude: searchContext.longitude,
    radiusMeters,
    maxCandidates,
    requireConfirmedOpenNow: filters.timeMode === 'NOW',
  },
  places: {
    query,
    latitude: searchContext.latitude,
    longitude: searchContext.longitude,
    radiusMeters,
    requestedDateTime: filters.requestedDateTime,
    timeMode: filters.timeMode,
    budget: filters.budget,
    partySize: filters.partySize,
    maxCandidates,
  },
  events: {
    query,
    latitude: searchContext.latitude,
    longitude: searchContext.longitude,
    radiusMeters,
    requestedDateTime: filters.requestedDateTime,
    availabilityMinutes,
    destinationTimeZone: searchContext.timeZone,
    timeMode: filters.timeMode,
    nowWindowMinutes,
    maxCandidates,
  },
});
