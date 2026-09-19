import type {
  DiscoveryBudget,
  DiscoveryAvailability,
  DiscoveryAge,
  DiscoveryFilters,
  DiscoveryPartySize,
} from './types';
import { getDeviceTimeZone, getNearestFutureSelection } from './zonedWhen';

export const createDefaultDiscoveryFilters = (now: Date = new Date()): DiscoveryFilters => {
  const timeZone = getDeviceTimeZone();
  const selection = getNearestFutureSelection(timeZone, now);
  return ({
  location: { mode: 'current', label: 'Current location', timeZone },
  timeMode: 'NOW',
  requestedLocalDate: selection.dateKey,
  requestedLocalTime: selection.timeKey,
  requestedDateTime: selection.requestedDateTime,
  availability: 'flexible',
  budget: 'flexible',
  partySize: 'any',
  age: 'any',
});
};

export const DEFAULT_DISCOVERY_FILTERS: DiscoveryFilters = createDefaultDiscoveryFilters();

export const BUDGET_OPTIONS: readonly { value: DiscoveryBudget; label: string }[] = [
  { value: 'flexible', label: 'Flexible' },
  { value: 'free', label: 'Free' },
  { value: '$', label: '$' },
  { value: '$$', label: '$$' },
  { value: '$$$', label: '$$$' },
];

export const AVAILABILITY_OPTIONS: readonly { value: DiscoveryAvailability; label: string; minutes?: number }[] = [
  { value: 'flexible', label: 'Flexible' },
  { value: '60', label: '1 hr', minutes: 60 },
  { value: '120', label: '2 hrs', minutes: 120 },
  { value: '180', label: '3 hrs', minutes: 180 },
  { value: '240', label: '4+ hrs', minutes: 240 },
];

/** Older sessions used a time-of-day value here; duration is now independent from When. */
export const normalizeDiscoveryAvailability = (value: unknown): DiscoveryAvailability =>
  value === '60' || value === '120' || value === '180' || value === '240' || value === 'flexible'
    ? value
    : 'flexible';

export const PARTY_SIZE_OPTIONS: readonly {
  value: DiscoveryPartySize;
  label: string;
}[] = [
  { value: 'any', label: 'Any' },
  { value: 'solo', label: 'Solo' },
  { value: 'two', label: '2 people' },
  { value: 'small_group', label: '3–4 people' },
  { value: 'large_group', label: '5+ people' },
];

export const AGE_OPTIONS: readonly {
  value: DiscoveryAge;
  label: string;
}[] = [
  { value: 'any', label: 'Any' },
  { value: 'kids', label: 'Kids' },
  { value: 'teens', label: 'Teens' },
  { value: 'adults', label: 'Adults' },
];
