import { AVAILABILITY_OPTIONS, BUDGET_OPTIONS, PARTY_SIZE_OPTIONS } from './options';
import type { DiscoverySearchContext } from './destination';
import { formatZonedRequestedDateTime } from './zonedWhen';
import type {
  DiscoveryConstraints,
  DiscoveryFilters,
  DiscoveryIntent,
  DiscoverySessionFields,
} from './types';

const normalizeQuery = (query: string): string =>
  query.trim().toLowerCase().replace(/\s+/g, ' ');

export const createDiscoveryIntent = (
  rawQuery: string,
  filters: DiscoveryFilters,
): DiscoveryIntent => ({
  rawQuery,
  normalizedQuery: normalizeQuery(rawQuery),
  filters: { ...filters },
});

export const mapDiscoveryFiltersToConstraints = (
  filters: DiscoveryFilters,
): DiscoveryConstraints => {
  const maximumPriceLevel =
    filters.budget === 'free'
      ? 0
      : filters.budget === '$'
        ? 1
        : filters.budget === '$$'
          ? 2
          : filters.budget === '$$$'
            ? 3
            : undefined;

  return {
    requestedDateTime: filters.requestedDateTime,
    ...(AVAILABILITY_OPTIONS.find((option) => option.value === filters.availability)?.minutes
      ? { availableMinutes: AVAILABILITY_OPTIONS.find((option) => option.value === filters.availability)!.minutes }
      : {}),
    ...(maximumPriceLevel === undefined ? {} : { maximumPriceLevel }),
    partySize: filters.partySize,
  };
};

export const formatDiscoveryFilterSummary = (
  filters: DiscoveryFilters,
  now: Date = new Date(),
): string => {
  const when = filters.timeMode === 'NOW'
    ? 'Now'
    : formatZonedRequestedDateTime(filters.requestedDateTime, filters.location.timeZone, now);
  const where = filters.location.mode === 'current' ? 'Nearby' : filters.location.label.split(',')[0];
  const availability = AVAILABILITY_OPTIONS.find((option) => option.value === filters.availability)?.label;
  const budget = BUDGET_OPTIONS.find((option) => option.value === filters.budget)?.label;
  const party = PARTY_SIZE_OPTIONS.find((option) => option.value === filters.partySize)?.label;
  return [when, where, availability, budget, party].filter(Boolean).join(' · ');
};

export const mapDiscoveryFiltersToSessionFields = (
  filters: DiscoveryFilters,
  radiusKm: number,
  searchContext?: DiscoverySearchContext | null,
): DiscoverySessionFields => {
  const constraints = mapDiscoveryFiltersToConstraints(filters);
  return {
    mood: null,
    socialContext: null,
    budget: filters.budget === 'flexible' ? null : filters.budget,
    availableMinutes: constraints.availableMinutes ?? null,
    requestedDateTime: constraints.requestedDateTime,
    searchLatitude: searchContext?.latitude ?? (filters.location.mode === 'destination' ? filters.location.latitude : null),
    searchLongitude: searchContext?.longitude ?? (filters.location.mode === 'destination' ? filters.location.longitude : null),
    searchLocationLabel: searchContext?.label ?? filters.location.label,
    searchTimezone: searchContext?.timeZone ?? filters.location.timeZone,
    radiusKm,
  };
};
