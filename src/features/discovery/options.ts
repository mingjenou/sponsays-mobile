import type {
  DiscoveryBudget,
  DiscoveryAvailability,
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
  partySize: 'two',
});
};

export const DEFAULT_DISCOVERY_FILTERS: DiscoveryFilters = createDefaultDiscoveryFilters();

export const BUDGET_OPTIONS: readonly { value: DiscoveryBudget; label: string }[] = [
  { value: 'free', label: 'Free' },
  { value: '$', label: '$' },
  { value: '$$', label: '$$' },
  { value: '$$$', label: '$$$' },
  { value: 'flexible', label: 'Flexible' },
];

export const AVAILABILITY_OPTIONS: readonly { value: DiscoveryAvailability; label: string; minutes?: number }[] = [
  { value: '60', label: '1 hr', minutes: 60 },
  { value: '120', label: '2 hrs', minutes: 120 },
  { value: '180', label: '3 hrs', minutes: 180 },
  { value: 'evening', label: 'Evening', minutes: 300 },
  { value: 'flexible', label: 'Flexible' },
];

export const PARTY_SIZE_OPTIONS: readonly {
  value: DiscoveryPartySize;
  label: string;
}[] = [
  { value: 'solo', label: 'Solo' },
  { value: 'two', label: '2 people' },
  { value: 'small_group', label: '3–4 people' },
  { value: 'large_group', label: '5+ people' },
];
