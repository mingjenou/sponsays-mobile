export type DiscoveryBudget = 'free' | '$' | '$$' | '$$$' | 'flexible';
export type DiscoveryPartySize = 'solo' | 'two' | 'small_group' | 'large_group';
export type DiscoveryAvailability = '60' | '120' | '180' | 'evening' | 'flexible';
export type DiscoveryTimeMode = 'NOW' | 'FUTURE';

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
    };

export interface DestinationSuggestion {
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
