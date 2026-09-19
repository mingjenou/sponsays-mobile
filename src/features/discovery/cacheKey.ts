import type { DiscoveryFilters } from './types';
import type { DiscoveryContext } from './context';

interface DiscoveryCacheKeyInput {
  authIdentity: string | null;
  query: string;
  filters: DiscoveryFilters;
  radiusKm: number;
  location?: {
    latitude: number;
    longitude: number;
    label?: string;
    source?: string;
    timeZone?: string;
  } | null;
}

export const buildDiscoveryCacheKey = ({
  authIdentity,
  query,
  filters,
  radiusKm,
  location,
}: DiscoveryCacheKeyInput): string => JSON.stringify({
  authIdentity,
  normalizedQuery: query.trim().toLowerCase().replace(/\s+/g, ' '),
  timeMode: filters.timeMode,
  requestedDateTime: filters.requestedDateTime,
  requestedLocalDate: filters.requestedLocalDate,
  requestedLocalTime: filters.requestedLocalTime,
  availability: filters.availability,
  customAvailabilityMinutes: filters.customAvailabilityMinutes ?? null,
  locationMode: filters.location.mode,
  locationLabel: filters.location.label,
  timeZone: filters.location.timeZone,
  destinationLatitude: filters.location.mode === 'destination' ? filters.location.latitude : null,
  destinationLongitude: filters.location.mode === 'destination' ? filters.location.longitude : null,
  destinationPlaceId: filters.location.mode === 'destination' ? filters.location.placeId : null,
  budget: filters.budget,
  customMaximumBudgetDollars: filters.customMaximumBudgetDollars ?? null,
  partySize: filters.partySize,
  customPartyCount: filters.customPartyCount ?? null,
  age: filters.age,
  radiusKm,
  latitude: location ? Number(location.latitude.toFixed(5)) : null,
  longitude: location ? Number(location.longitude.toFixed(5)) : null,
  searchLocationLabel: location?.label ?? null,
  searchCenterSource: location?.source ?? null,
  searchCenterTimeZone: location?.timeZone ?? null,
});

export const buildDiscoveryContextCacheKey = ({
  authIdentity,
  context,
  radiusKm,
}: {
  authIdentity: string | null;
  context: DiscoveryContext;
  radiusKm: number;
}): string => {
  if (!context.filters) {
    return JSON.stringify({
      authIdentity,
      locationMode: context.locationMode,
      latitude: Number(context.searchCenter.latitude.toFixed(5)),
      longitude: Number(context.searchCenter.longitude.toFixed(5)),
      locationLabel: context.locationLabel,
      timeZone: context.timeZone,
      temporalMode: context.temporalMode,
      requestedDateTime: context.requestedDateTime,
      normalizedQuery: context.query.trim().toLowerCase().replace(/\s+/g, ' '),
      radiusKm,
    });
  }
  return buildDiscoveryCacheKey({
    authIdentity,
    query: context.query,
    filters: context.filters,
    radiusKm,
    location: {
      latitude: context.searchCenter.latitude,
      longitude: context.searchCenter.longitude,
      label: context.locationLabel,
      source: context.searchCenter.source,
      timeZone: context.timeZone,
    },
  });
};
