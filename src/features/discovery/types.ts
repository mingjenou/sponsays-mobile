export type DiscoveryBudget = 'free' | '$' | '$$' | '$$$' | 'flexible';
export type DiscoveryPartySize = 'any' | 'solo' | 'two' | 'small_group' | 'large_group';
export type DiscoveryAge = 'any' | 'kids' | 'teens' | 'adults';
export type DiscoveryAvailability = '60' | '120' | '180' | '240' | 'flexible';
export type DiscoveryTimeMode = 'NOW' | 'FUTURE';

/** Optional, coarse search-localisation metadata. Coordinates remain authoritative elsewhere. */
export interface DiscoveryCoarseLocality {
  readonly localityLabel: string;
  readonly regionLabel?: string;
  readonly countryLabel?: string;
  readonly countryCode?: string;
}

export type DiscoveryLocationSelection =
  | {
      mode: 'current';
      label: 'Current location';
      timeZone: string;
    }
  | {
      mode: 'destination';
      label: string;
      latitude: number;
      longitude: number;
      placeId: string;
      timeZone: string;
      localityLabel?: string;
      regionLabel?: string;
      countryLabel?: string;
      countryCode?: string;
    };

export interface DestinationSuggestion {
  nativeCity?: Extract<DiscoveryLocationSelection, { mode: 'destination' }>;
  placeId: string;
  label: string;
  mainText: string;
  secondaryText?: string;
}

export interface DiscoveryFilters {
  location: DiscoveryLocationSelection;
  timeMode: DiscoveryTimeMode;
  requestedLocalDate: string;
  requestedLocalTime: string;
  requestedDateTime: string;
  availability: DiscoveryAvailability;
  budget: DiscoveryBudget;
  partySize: DiscoveryPartySize;
  age: DiscoveryAge;
  customAvailabilityMinutes?: number;
  customMaximumBudgetDollars?: number;
  customPartyCount?: number;
}

export interface DiscoveryIntent {
  rawQuery: string;
  normalizedQuery: string;
  filters: DiscoveryFilters;
}

export interface DiscoveryConstraints {
  requestedDateTime: string;
  availableMinutes?: number;
  maximumPriceLevel?: number;
  partySize: DiscoveryPartySize;
  age: DiscoveryAge;
}

export interface DiscoverySessionFields {
  mood: null;
  socialContext: null;
  budget: string | null;
  availableMinutes: number | null;
  requestedDateTime: string;
  searchLatitude: number | null;
  searchLongitude: number | null;
  searchLocationLabel: string;
  searchTimezone: string;
  radiusKm: number;
}
