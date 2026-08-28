import type { DiscoveryCandidateKind, PlaceCandidate } from '../../types/place.ts';
import {
  GOOGLE_PLACES_FIELD_MASK,
  normalizeGoogleTextSearchResponse,
  type GoogleTextSearchPayload,
} from './googlePlaces.ts';
import {
  GLOBAL_MVP_PROVIDER_SEARCH_LANGUAGE,
  type ProviderSearchLanguage,
} from '../platform/languagePolicy.ts';

export type { GoogleTextSearchPayload } from './googlePlaces.ts';

export const GOOGLE_NEARBY_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchNearby';
export const GOOGLE_NEARBY_FIELD_MASK = GOOGLE_PLACES_FIELD_MASK;
export const MAX_NEARBY_RESULTS = 30;
export const DEFAULT_NEARBY_RADIUS_METERS = 5_000;
export const MAX_NEARBY_RADIUS_METERS = 20_000;
export const MAX_NEARBY_PROVIDER_CALLS = 3;
export const MAX_SURPRISE_NEARBY_PROVIDER_CALLS = 2;

export type NearbyDiscoveryProfile = 'broad' | 'surprise_support';

export const getAroundMeProviderMode = (userId?: string | null): 'live' | 'demo' => userId ? 'live' : 'demo';

export interface NearbyRequest {
  latitude: number;
  longitude: number;
  radiusMeters?: number;
  maxCandidates?: number;
  requireConfirmedOpenNow?: boolean;
  profile?: NearbyDiscoveryProfile;
}

export interface NearbyBody {
  includedTypes: string[];
  maxResultCount: number;
  rankPreference: 'POPULARITY';
  locationRestriction: { circle: { center: { latitude: number; longitude: number }; radius: number } };
  languageCode: ProviderSearchLanguage;
}

// These groups are provider implementation details, never user-facing filters.
// Three bounded calls provide variety without a large provider fan-out.
export const BROAD_NEARBY_GROUPS = [
  ['restaurant', 'vegetarian_restaurant'],
  ['cafe', 'bakery', 'bar', 'movie_theater', 'performing_arts_theater', 'amusement_center'],
  ['museum', 'art_gallery', 'tourist_attraction', 'park', 'hiking_area', 'national_park', 'botanical_garden'],
] as const;

// Empty Surprise combines this factual coverage with semantic Text Search and
// events. These two groups intentionally complement that semantic source while
// keeping the initial provider fan-out bounded.
export const SURPRISE_NEARBY_GROUPS = [
  [
    'adventure_sports_center', 'amusement_center', 'amusement_park', 'aquarium',
    'bowling_alley', 'casino', 'comedy_club', 'concert_hall', 'event_venue',
    'go_karting_venue', 'indoor_playground', 'karaoke', 'live_music_venue',
    'miniature_golf_course', 'movie_theater', 'paintball_center',
    'performing_arts_theater', 'video_arcade',
  ],
  [
    'art_gallery', 'bakery', 'bar', 'botanical_garden', 'cafe', 'cultural_center',
    'historical_landmark', 'museum', 'observation_deck', 'opera_house',
    'philharmonic_hall', 'planetarium', 'restaurant', 'tourist_attraction',
    'vegetarian_restaurant', 'vineyard', 'visitor_center', 'zoo',
  ],
] as const;

const boundedRadius = (request: NearbyRequest): number =>
  Math.min(MAX_NEARBY_RADIUS_METERS, Math.max(500, request.radiusMeters ?? DEFAULT_NEARBY_RADIUS_METERS));

const boundedCandidateCount = (request: NearbyRequest): number =>
  Math.min(MAX_NEARBY_RESULTS, Math.max(1, request.maxCandidates ?? MAX_NEARBY_RESULTS));

export const buildBroadNearbySearches = (
  request: NearbyRequest,
  languageCode: ProviderSearchLanguage = GLOBAL_MVP_PROVIDER_SEARCH_LANGUAGE,
): NearbyBody[] => {
  const requestedCount = boundedCandidateCount(request);
  const groups = request.profile === 'surprise_support' ? SURPRISE_NEARBY_GROUPS : BROAD_NEARBY_GROUPS;
  const maximumCalls = request.profile === 'surprise_support'
    ? MAX_SURPRISE_NEARBY_PROVIDER_CALLS
    : MAX_NEARBY_PROVIDER_CALLS;
  const perGroupCount = Math.min(20, Math.max(8, Math.ceil(requestedCount / groups.length) + 2));
  return groups.slice(0, maximumCalls).map((includedTypes) => ({
    includedTypes: [...includedTypes],
    maxResultCount: perGroupCount,
    rankPreference: 'POPULARITY',
    locationRestriction: {
      circle: {
        center: { latitude: request.latitude, longitude: request.longitude },
        radius: boundedRadius(request),
      },
    },
    languageCode,
  }));
};

export const validateNearbyRequest = (
  value: unknown,
): { ok: true; value: NearbyRequest & { radiusMeters: number; maxCandidates: number; requireConfirmedOpenNow: boolean; profile: NearbyDiscoveryProfile } } | { ok: false; message: string } => {
  if (!value || typeof value !== 'object') return { ok: false, message: 'Request body must be an object.' };
  const input = value as Record<string, unknown>;
  const latitude = Number(input.latitude);
  const longitude = Number(input.longitude);
  const radiusMeters = input.radiusMeters === undefined ? DEFAULT_NEARBY_RADIUS_METERS : Number(input.radiusMeters);
  const maxCandidates = input.maxCandidates === undefined ? MAX_NEARBY_RESULTS : Number(input.maxCandidates);
  const requireConfirmedOpenNow = input.requireConfirmedOpenNow === undefined ? true : input.requireConfirmedOpenNow;
  const profile = input.profile === undefined ? 'broad' : input.profile;
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) return { ok: false, message: 'Latitude is invalid.' };
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) return { ok: false, message: 'Longitude is invalid.' };
  if (!Number.isFinite(radiusMeters) || radiusMeters < 500 || radiusMeters > MAX_NEARBY_RADIUS_METERS) return { ok: false, message: 'Radius is invalid.' };
  if (!Number.isInteger(maxCandidates) || maxCandidates < 1 || maxCandidates > MAX_NEARBY_RESULTS) return { ok: false, message: 'Candidate count is invalid.' };
  if (typeof requireConfirmedOpenNow !== 'boolean') return { ok: false, message: 'Open-now requirement is invalid.' };
  if (profile !== 'broad' && profile !== 'surprise_support') return { ok: false, message: 'Discovery profile is invalid.' };
  return { ok: true, value: { latitude, longitude, radiusMeters, maxCandidates, requireConfirmedOpenNow, profile } };
};

const activityTypes = new Set([
  'adventure_sports_center',
  'amusement_center',
  'amusement_park',
  'aquarium',
  'art_gallery',
  'botanical_garden',
  'bowling_alley',
  'casino',
  'comedy_club',
  'concert_hall',
  'cultural_center',
  'event_venue',
  'go_karting_venue',
  'historical_landmark',
  'hiking_area',
  'indoor_playground',
  'karaoke',
  'live_music_venue',
  'miniature_golf_course',
  'movie_theater',
  'museum',
  'national_park',
  'observation_deck',
  'opera_house',
  'paintball_center',
  'park',
  'performing_arts_theater',
  'philharmonic_hall',
  'planetarium',
  'tourist_attraction',
  'video_arcade',
  'vineyard',
  'visitor_center',
  'zoo',
]);

export const classifyNearbyCandidate = (candidate: PlaceCandidate): Exclude<DiscoveryCandidateKind, 'EVENT'> =>
  candidate.types?.some((type) => activityTypes.has(type)) ? 'ACTIVITY' : 'PLACE';

export const isCurrentlyOpenNearbyCandidate = (candidate: PlaceCandidate): boolean =>
  candidate.businessStatus !== 'CLOSED_PERMANENTLY' && candidate.isOpen === true;

export const dedupeNearbyCandidates = (
  candidates: PlaceCandidate[],
  maxCandidates = MAX_NEARBY_RESULTS,
  requireConfirmedOpenNow = false,
): PlaceCandidate[] => {
  const ids = new Set<string>();
  const sourceCoordinates = new Set<string>();
  return candidates.filter((candidate) => {
    if (candidate.businessStatus === 'CLOSED_PERMANENTLY') return false;
    if (requireConfirmedOpenNow && !isCurrentlyOpenNearbyCandidate(candidate)) return false;
    const identity = `${candidate.provider}:${candidate.providerId}`;
    const coordinate = `${candidate.source}:${candidate.name.trim().toLowerCase()}:${candidate.latitude.toFixed(5)},${candidate.longitude.toFixed(5)}`;
    if (ids.has(identity) || sourceCoordinates.has(coordinate)) return false;
    ids.add(identity);
    sourceCoordinates.add(coordinate);
    return true;
  }).slice(0, maxCandidates);
};

const normalizePayload = (payload: GoogleTextSearchPayload, request: NearbyRequest): PlaceCandidate[] =>
  normalizeGoogleTextSearchResponse(payload, request).candidates.map((candidate) => ({
    ...candidate,
    kind: classifyNearbyCandidate(candidate),
    source: 'google_places_nearby_search' as const,
    ...(candidate.googleMapsUri ? { sourceUrl: candidate.googleMapsUri } : {}),
  }));

export const interleaveNearbyCandidateGroups = (
  groups: readonly PlaceCandidate[][],
): PlaceCandidate[] => {
  const longestGroup = Math.max(0, ...groups.map((group) => group.length));
  const interleaved: PlaceCandidate[] = [];
  for (let candidateIndex = 0; candidateIndex < longestGroup; candidateIndex += 1) {
    groups.forEach((group) => {
      const candidate = group[candidateIndex];
      if (candidate) interleaved.push(candidate);
    });
  }
  return interleaved;
};

export type NearbyBalanceGroup =
  | 'restaurant'
  | 'dessert_bakery'
  | 'cafe'
  | 'drink'
  | 'entertainment'
  | 'culture'
  | 'outdoors'
  | 'attraction'
  | 'other';

export const getNearbyBalanceGroup = (candidate: PlaceCandidate): NearbyBalanceGroup => {
  const types = new Set([candidate.primaryType, ...(candidate.types ?? [])].filter(Boolean));
  if ([...types].some((type) => type === 'restaurant' || type?.endsWith('_restaurant'))) return 'restaurant';
  if (['bakery', 'dessert_shop', 'ice_cream_shop', 'candy_store'].some((type) => types.has(type))) return 'dessert_bakery';
  if (['cafe', 'coffee_shop'].some((type) => types.has(type))) return 'cafe';
  if (['bar', 'pub', 'night_club', 'cocktail_bar', 'brewpub'].some((type) => types.has(type))) return 'drink';
  if (['adventure_sports_center', 'amusement_center', 'amusement_park', 'bowling_alley', 'casino', 'comedy_club', 'concert_hall', 'event_venue', 'go_karting_venue', 'indoor_playground', 'karaoke', 'live_music_venue', 'miniature_golf_course', 'movie_theater', 'paintball_center', 'performing_arts_theater', 'philharmonic_hall', 'video_arcade'].some((type) => types.has(type))) return 'entertainment';
  if (['museum', 'art_gallery', 'cultural_center', 'historical_landmark', 'observation_deck', 'opera_house', 'planetarium'].some((type) => types.has(type))) return 'culture';
  if (['park', 'hiking_area', 'national_park', 'botanical_garden', 'beach'].some((type) => types.has(type))) return 'outdoors';
  if (['aquarium', 'tourist_attraction', 'vineyard', 'visitor_center', 'zoo'].some((type) => types.has(type))) return 'attraction';
  return 'other';
};

export const balanceNearbyCandidateTypes = (
  candidates: readonly PlaceCandidate[],
): PlaceCandidate[] => {
  const groups = new Map<NearbyBalanceGroup, PlaceCandidate[]>();
  candidates.forEach((candidate) => {
    const group = getNearbyBalanceGroup(candidate);
    groups.set(group, [...(groups.get(group) ?? []), candidate]);
  });
  return interleaveNearbyCandidateGroups([...groups.values()]);
};

export const normalizeGoogleNearbyResponses = (
  payloads: GoogleTextSearchPayload[],
  request: NearbyRequest,
) => ({
  candidates: dedupeNearbyCandidates(
    interleaveNearbyCandidateGroups(payloads.map((payload) =>
      balanceNearbyCandidateTypes(normalizePayload(payload, request)))),
    boundedCandidateCount(request),
    request.requireConfirmedOpenNow === true,
  ),
  health: 'HEALTHY' as const,
  source: 'google_places_nearby_search' as const,
});

export const normalizeGoogleNearbyResponse = (payload: GoogleTextSearchPayload, request: NearbyRequest) =>
  normalizeGoogleNearbyResponses([payload], request);

export const selectNearbyCandidate = (candidates: PlaceCandidate[], providerId: string): PlaceCandidate | undefined =>
  candidates.find((candidate) => candidate.providerId === providerId);
