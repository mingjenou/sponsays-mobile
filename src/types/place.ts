export type DiscoveryCandidateKind = 'PLACE' | 'EVENT' | 'ACTIVITY';

export interface CandidateBase {
  id: string;
  providerId: string;
  name: string;
  category?: string;
  subCategory?: string;
  types?: string[];
  description?: string;
  sourceUrl?: string;
  imageUrl?: string;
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
  verificationConfidence?: {
    placeExistence: 'high' | 'medium';
    scheduledTime: 'none';
  };
}

export interface EventCandidate extends CandidateBase {
  kind: 'EVENT';
  provider: 'ticketmaster';
  source: 'ticketmaster_discovery';
  startsAt: string;
  endsAt?: string;
  timeZone?: string;
  eventStatus?: string;
  venueName?: string;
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
