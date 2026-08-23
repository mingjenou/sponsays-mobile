import type { DiscoveryFilters } from './types';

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
  locationMode: filters.location.mode,
  locationLabel: filters.location.label,
  timeZone: filters.location.timeZone,
  destinationLatitude: filters.location.mode === 'destination' ? filters.location.latitude : null,
  destinationLongitude: filters.location.mode === 'destination' ? filters.location.longitude : null,
  destinationPlaceId: filters.location.mode === 'destination' ? filters.location.placeId : null,
  budget: filters.budget,
  partySize: filters.partySize,
  radiusKm,
  latitude: location ? Number(location.latitude.toFixed(5)) : null,
  longitude: location ? Number(location.longitude.toFixed(5)) : null,
  searchLocationLabel: location?.label ?? null,
  searchCenterSource: location?.source ?? null,
  searchCenterTimeZone: location?.timeZone ?? null,
});
