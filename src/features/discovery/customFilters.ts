import { getMaximumPriceLevelForBudget } from '@/src/features/platform/budget';
import type {
  DiscoveryBudget,
  DiscoveryFilters,
  DiscoveryLocationSelection,
  DiscoveryPartySize,
} from './types';
import { createTimeOptions } from './when';
import {
  ensureZonedSelectionIsFuture,
  getDeviceTimeZone,
  getNearestFutureSelection,
  resolveZonedDateTime,
} from './zonedWhen';

export const MIN_CUSTOM_AVAILABILITY_MINUTES = 15;
export const MAX_CUSTOM_AVAILABILITY_MINUTES = 12 * 60;
export const CUSTOM_AVAILABILITY_STEP_MINUTES = 15;
export const MIN_CUSTOM_PARTY_COUNT = 1;
export const MAX_CUSTOM_PARTY_COUNT = 20;

export interface CustomFilterPillState {
  readonly time?: string;
  readonly destination?: string;
  readonly availability?: string;
  readonly budget?: string;
  readonly party?: string;
}

export const CUSTOM_AVAILABILITY_OPTIONS = Array.from(
  { length: MAX_CUSTOM_AVAILABILITY_MINUTES / CUSTOM_AVAILABILITY_STEP_MINUTES },
  (_unused, index) => {
    const value = (index + 1) * CUSTOM_AVAILABILITY_STEP_MINUTES;
    return { value, label: formatCustomDuration(value) };
  },
);

export const CUSTOM_PARTY_OPTIONS = Array.from(
  { length: MAX_CUSTOM_PARTY_COUNT },
  (_unused, index) => {
    const value = index + 1;
    return { value, label: formatPartyCount(value) };
  },
);

export const CUSTOM_BUDGET_OPTIONS = [
  { value: 0, label: 'Free' },
  { value: 1, label: 'Low' },
  { value: 2, label: 'Moderate' },
  { value: 3, label: 'High' },
  { value: 4, label: 'Very high' },
] as const;

export function formatCustomDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (!hours) return `${remainingMinutes} min`;
  if (!remainingMinutes) return `${hours} hr${hours === 1 ? '' : 's'}`;
  return `${hours} hr${hours === 1 ? '' : 's'} ${remainingMinutes} min`;
}

export function formatPartyCount(count: number): string {
  return `${count} ${count === 1 ? 'person' : 'people'}`;
}

export const mapExactPartyCount = (count: number): DiscoveryPartySize =>
  count === 1 ? 'solo' : count === 2 ? 'two' : count <= 4 ? 'small_group' : 'large_group';

export const getCustomBudgetLabel = (maximumPriceLevel: number): string | undefined => {
  const option = CUSTOM_BUDGET_OPTIONS.find(({ value }) => value === maximumPriceLevel);
  return option ? `Up to ${option.label}` : undefined;
};

export const getEffectiveMaximumPriceLevel = (filters: DiscoveryFilters): number | undefined =>
  filters.customMaximumPriceLevel ?? getMaximumPriceLevelForBudget(filters.budget);

export const getCustomFilterPills = (filters: DiscoveryFilters): CustomFilterPillState => ({
  ...(filters.timeMode === 'FUTURE'
    ? { time: createTimeOptions().find(({ timeKey }) => timeKey === filters.requestedLocalTime)?.label }
    : {}),
  ...(filters.location.mode === 'destination' ? { destination: filters.location.label } : {}),
  ...(filters.customAvailabilityMinutes !== undefined
    ? { availability: formatCustomDuration(filters.customAvailabilityMinutes) }
    : {}),
  ...(filters.customMaximumPriceLevel !== undefined
    ? { budget: getCustomBudgetLabel(filters.customMaximumPriceLevel) }
    : {}),
  ...(filters.customPartyCount !== undefined ? { party: formatPartyCount(filters.customPartyCount) } : {}),
});

export const createDiscoveryFilterDraft = (filters: DiscoveryFilters): DiscoveryFilters => ({
  ...filters,
  location: { ...filters.location },
});

export const commitDiscoveryFilterDraft = (draft: DiscoveryFilters): DiscoveryFilters =>
  createDiscoveryFilterDraft(draft);

export const selectPresetAvailability = (
  filters: DiscoveryFilters,
  availability: DiscoveryFilters['availability'],
): DiscoveryFilters => {
  const { customAvailabilityMinutes: _removed, ...rest } = filters;
  return { ...rest, availability };
};

export const setCustomAvailability = (filters: DiscoveryFilters, minutes: number): DiscoveryFilters => {
  if (!Number.isInteger(minutes) || minutes < MIN_CUSTOM_AVAILABILITY_MINUTES ||
    minutes > MAX_CUSTOM_AVAILABILITY_MINUTES || minutes % CUSTOM_AVAILABILITY_STEP_MINUTES !== 0) {
    throw new Error('Custom availability must be between 15 minutes and 12 hours in 15-minute steps.');
  }
  return { ...filters, availability: 'flexible', customAvailabilityMinutes: minutes };
};

export const removeCustomAvailability = (filters: DiscoveryFilters): DiscoveryFilters =>
  selectPresetAvailability(filters, 'flexible');

export const selectPresetPartySize = (
  filters: DiscoveryFilters,
  partySize: DiscoveryPartySize,
): DiscoveryFilters => {
  const { customPartyCount: _removed, ...rest } = filters;
  return { ...rest, partySize };
};

export const setCustomPartyCount = (filters: DiscoveryFilters, count: number): DiscoveryFilters => {
  if (!Number.isInteger(count) || count < MIN_CUSTOM_PARTY_COUNT || count > MAX_CUSTOM_PARTY_COUNT) {
    throw new Error('Custom party size must be between 1 and 20 people.');
  }
  return { ...filters, partySize: mapExactPartyCount(count), customPartyCount: count };
};

export const removeCustomPartyCount = (filters: DiscoveryFilters): DiscoveryFilters =>
  selectPresetPartySize(filters, 'two');

export const selectPresetBudget = (
  filters: DiscoveryFilters,
  budget: DiscoveryBudget,
): DiscoveryFilters => {
  const { customMaximumPriceLevel: _removed, ...rest } = filters;
  return { ...rest, budget };
};

export const setCustomMaximumPriceLevel = (
  filters: DiscoveryFilters,
  maximumPriceLevel: number,
): DiscoveryFilters => {
  if (!Number.isInteger(maximumPriceLevel) || maximumPriceLevel < 0 || maximumPriceLevel > 4) {
    throw new Error('Custom price level must be between Free and Very high.');
  }
  return { ...filters, budget: 'flexible', customMaximumPriceLevel: maximumPriceLevel };
};

export const removeCustomMaximumPriceLevel = (filters: DiscoveryFilters): DiscoveryFilters =>
  selectPresetBudget(filters, 'flexible');

export const removeCustomTime = (filters: DiscoveryFilters, now: Date = new Date()): DiscoveryFilters => {
  const selection = getNearestFutureSelection(filters.location.timeZone, now);
  return {
    ...filters,
    timeMode: 'NOW',
    requestedLocalDate: selection.dateKey,
    requestedLocalTime: selection.timeKey,
    requestedDateTime: selection.requestedDateTime,
  };
};

export const changeFilterLocation = (
  filters: DiscoveryFilters,
  location: DiscoveryLocationSelection,
  now: Date = new Date(),
): DiscoveryFilters => {
  const selection = filters.timeMode === 'NOW'
    ? getNearestFutureSelection(location.timeZone, now)
    : (() => {
        const requestedDateTime = resolveZonedDateTime(
          filters.requestedLocalDate,
          filters.requestedLocalTime,
          location.timeZone,
        );
        return Date.parse(requestedDateTime) < now.getTime()
          ? getNearestFutureSelection(location.timeZone, now)
          : ensureZonedSelectionIsFuture(
              filters.requestedLocalDate,
              filters.requestedLocalTime,
              location.timeZone,
              now,
            );
      })();
  return {
    ...filters,
    location,
    requestedLocalDate: selection.dateKey,
    requestedLocalTime: selection.timeKey,
    requestedDateTime: selection.requestedDateTime,
  };
};

export const removeCustomDestination = (
  filters: DiscoveryFilters,
  timeZone: string = getDeviceTimeZone(),
  now: Date = new Date(),
): DiscoveryFilters => changeFilterLocation(
  filters,
  { mode: 'current', label: 'Current location', timeZone },
  now,
);
