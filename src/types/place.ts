export type DiscoveryCandidateKind = 'PLACE' | 'EVENT' | 'ACTIVITY';
export type CandidateSourceType = 'place' | 'ticketing' | 'official_site' | 'event_feed' | 'activity' | 'demo';
export type EventAttendanceMode = 'FIXED_START' | 'CONTINUOUS' | 'DROP_IN' | 'UNKNOWN';

export interface PlaceOpeningHoursDate {
  year: number;
  month: number;
  day: number;
}

export interface PlaceOpeningHoursPoint {
  day: number;
  hour: number;
  minute: number;
  date?: PlaceOpeningHoursDate;
  truncated?: boolean;
}

export interface PlaceOpeningHoursPeriod {
  open: PlaceOpeningHoursPoint;
  close?: PlaceOpeningHoursPoint;
}

export interface CandidatePhotoAttribution {
  displayName: string;
  uri?: string;
  photoUri?: string;
}

export interface CandidatePlacePhoto {
  resourceName: string;
  widthPx?: number;
  heightPx?: number;
  authorAttributions: CandidatePhotoAttribution[];
}

export interface CandidateBase {
  id: string;
  providerId: string;
  name: string;
  category?: string;
  subCategory?: string;
  primaryType?: string;
  primaryTypeDisplayName?: string;
  providerTypeLabel?: string;
  types?: string[];
  description?: string;
  sourceUrl?: string;
  sourceName?: string;
  sourceType?: CandidateSourceType;
  imageUrl?: string;
  placePhoto?: CandidatePlacePhoto;
  address?: string;
  latitude: number;
  longitude: number;
  distanceKm?: number;
  priceLevel?: number;
  estimatedDurationMinutes?: number;
  businessStatus?: string;
  rating?: number;
  userRatingCount?: number;
  reviewCount?: number;
  isOpen?: boolean;
  servesVegetarianFood?: boolean;
  liveMusic?: boolean;
  googleMapsUri?: string;
  officialWebsiteUrl?: string;
  tags: string[];
}

export interface PlaceCandidate extends CandidateBase {
  kind?: 'PLACE' | 'ACTIVITY';
  provider: 'mock' | 'google_places';
  source: 'mock' | 'google_places_text_search' | 'google_places_nearby_search';
  businessStatus?: string;
  rating?: number;
  userRatingCount?: number;
  reviewCount?: number;
  estimatedDurationMinutes?: number;
  isOpen?: boolean;
  servesVegetarianFood?: boolean;
  liveMusic?: boolean;
  googleMapsUri?: string;
  regularOpeningPeriods?: PlaceOpeningHoursPeriod[];
  currentOpeningPeriods?: PlaceOpeningHoursPeriod[];
  currentOpeningSpecialDays?: PlaceOpeningHoursDate[];
  verificationConfidence?: {
    placeExistence: 'high' | 'medium';
    scheduledTime: 'none';
  };
}

export interface EventCandidate extends CandidateBase {
  kind: 'EVENT';
  provider: string;
  source: string;
  startsAt: string;
  endsAt?: string;
  timeZone?: string;
  eventStatus?: string;
  attendanceMode?: EventAttendanceMode;
  venueName?: string;
  eventSegment?: string;
  eventGenre?: string;
  eventSubGenre?: string;
  priceMin?: number;
  priceMax?: number;
  currency?: string;
  ticketUrl?: string;
  opportunityScarcity: number;
  verificationConfidence: {
    placeExistence: 'high' | 'medium';
    scheduledTime: 'high';
  };
}

export type DiscoveryCandidate = PlaceCandidate | EventCandidate;

export const isEventCandidate = (candidate: DiscoveryCandidate): candidate is EventCandidate =>
  candidate.kind === 'EVENT';
