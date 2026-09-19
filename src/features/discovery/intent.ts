import { AGE_OPTIONS, AVAILABILITY_OPTIONS, BUDGET_OPTIONS, normalizeDiscoveryAvailability, PARTY_SIZE_OPTIONS } from './options';
import type { DiscoveryContext } from './context';
import type { DiscoverySearchContext } from './destination';
import { formatZonedRequestedDateTime } from './zonedWhen';
import type {
  DiscoveryConstraints,
  DiscoveryFilters,
  DiscoveryIntent,
  DiscoverySessionFields,
} from './types';
import {
  formatCustomDuration,
  formatPartyCount,
  getCustomBudgetLabel,
  getEffectiveMaximumPriceLevel,
  mapExactPartyCount,
} from './customFilters';

const normalizeQuery = (query: string): string =>
  query.trim().toLowerCase().replace(/\s+/g, ' ');

export const createDiscoveryIntent = (
  rawQuery: string,
  filters: DiscoveryFilters,
): DiscoveryIntent => ({
  rawQuery,
  normalizedQuery: normalizeQuery(rawQuery),
  filters: { ...filters, availability: normalizeDiscoveryAvailability(filters.availability) },
});

export const mapDiscoveryFiltersToConstraints = (
  filters: DiscoveryFilters,
): DiscoveryConstraints => {
  const availability = normalizeDiscoveryAvailability(filters.availability);
  const presetAvailabilityMinutes = AVAILABILITY_OPTIONS.find(
    (option) => option.value === availability,
  )?.minutes;
  const availableMinutes = filters.customAvailabilityMinutes ?? presetAvailabilityMinutes;
  const maximumPriceLevel = getEffectiveMaximumPriceLevel(filters);

  return {
    requestedDateTime: filters.requestedDateTime,
    ...(availableMinutes === undefined ? {} : { availableMinutes }),
    ...(maximumPriceLevel === undefined ? {} : { maximumPriceLevel }),
    partySize: filters.customPartyCount === undefined
      ? filters.partySize
      : mapExactPartyCount(filters.customPartyCount),
    age: filters.age,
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
  const availability = filters.customAvailabilityMinutes === undefined
    ? AVAILABILITY_OPTIONS.find((option) => option.value === normalizeDiscoveryAvailability(filters.availability))?.label
    : formatCustomDuration(filters.customAvailabilityMinutes);
  const budget = filters.customMaximumBudgetDollars === undefined
    ? BUDGET_OPTIONS.find((option) => option.value === filters.budget)?.label
    : getCustomBudgetLabel(filters.customMaximumBudgetDollars);
  const party = filters.customPartyCount === undefined
    ? PARTY_SIZE_OPTIONS.find((option) => option.value === filters.partySize)?.label
    : formatPartyCount(filters.customPartyCount);
  const age = filters.age === 'any'
    ? undefined
    : AGE_OPTIONS.find((option) => option.value === filters.age)?.label;
  return [when, where, availability, budget, party, age].filter(Boolean).join(' · ');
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

export const mapDiscoveryContextToSessionFields = (
  context: DiscoveryContext,
  radiusKm: number,
): DiscoverySessionFields | undefined => context.filters
  ? mapDiscoveryFiltersToSessionFields(
      context.filters,
      radiusKm,
      {
        mode: context.locationMode === 'DESTINATION' ? 'destination' :
          context.locationMode === 'MAP_VIEWPORT' ? 'map_viewport' : 'current',
        latitude: context.searchCenter.latitude,
        longitude: context.searchCenter.longitude,
        label: context.locationLabel,
        timeZone: context.timeZone,
        source: context.searchCenter.source,
        ...(context.placeId ? { placeId: context.placeId } : {}),
      },
    )
  : undefined;
