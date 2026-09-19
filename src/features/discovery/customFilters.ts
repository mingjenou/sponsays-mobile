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
export const MIN_CUSTOM_BUDGET_DOLLARS = 10;
export const MAX_CUSTOM_BUDGET_DOLLARS = 200;
export const CUSTOM_BUDGET_STEP_DOLLARS = 10;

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

export const CUSTOM_BUDGET_OPTIONS = Array.from(
  { length: MAX_CUSTOM_BUDGET_DOLLARS / CUSTOM_BUDGET_STEP_DOLLARS },
  (_unused, index) => {
    const value = (index + 1) * CUSTOM_BUDGET_STEP_DOLLARS;
    return { value, label: `$${value}` };
  },
);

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

export const getCustomBudgetLabel = (maximumBudgetDollars: number): string | undefined =>
  CUSTOM_BUDGET_OPTIONS.some(({ value }) => value === maximumBudgetDollars)
    ? `Up to $${maximumBudgetDollars}`
    : undefined;

/** Live providers expose relative price tiers, so exact dollar choices use a bounded compatibility tier. */
export const mapCustomBudgetToMaximumPriceLevel = (maximumBudgetDollars: number): number =>
  Math.min(4, Math.max(1, Math.ceil(maximumBudgetDollars / 50)));

export const getEffectiveMaximumPriceLevel = (filters: DiscoveryFilters): number | undefined =>
  filters.customMaximumBudgetDollars === undefined
    ? getMaximumPriceLevelForBudget(filters.budget)
    : mapCustomBudgetToMaximumPriceLevel(filters.customMaximumBudgetDollars);

export const getCustomFilterPills = (filters: DiscoveryFilters): CustomFilterPillState => ({
  ...(filters.timeMode === 'FUTURE'
    ? { time: createTimeOptions().find(({ timeKey }) => timeKey === filters.requestedLocalTime)?.label }
    : {}),
  ...(filters.location.mode === 'destination' ? { destination: filters.location.label } : {}),
  ...(filters.customAvailabilityMinutes !== undefined
    ? { availability: formatCustomDuration(filters.customAvailabilityMinutes) }
    : {}),
  ...(filters.customMaximumBudgetDollars !== undefined
    ? { budget: getCustomBudgetLabel(filters.customMaximumBudgetDollars) }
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
  const { customMaximumBudgetDollars: _removed, ...rest } = filters;
  return { ...rest, budget };
};

export const setCustomMaximumBudget = (
  filters: DiscoveryFilters,
  maximumBudgetDollars: number,
): DiscoveryFilters => {
  if (!Number.isInteger(maximumBudgetDollars) ||
    maximumBudgetDollars < MIN_CUSTOM_BUDGET_DOLLARS ||
    maximumBudgetDollars > MAX_CUSTOM_BUDGET_DOLLARS ||
    maximumBudgetDollars % CUSTOM_BUDGET_STEP_DOLLARS !== 0) {
    throw new Error('Custom budget must be between $10 and $200 in $10 steps.');
  }
  return { ...filters, budget: 'flexible', customMaximumBudgetDollars: maximumBudgetDollars };
};

export const removeCustomMaximumBudget = (filters: DiscoveryFilters): DiscoveryFilters =>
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
