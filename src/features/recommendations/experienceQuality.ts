import { getVerifiedCandidateTypes } from '@/src/features/recommendations/candidateAction';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';

export const EXPERIENCE_TYPES = [
  'LIVE_MUSIC',
  'COMEDY',
  'KARAOKE',
  'DARTS',
  'BOWLING',
  'ARCADE',
  'ESCAPE_ROOM',
  'CINEMA',
  'THEATRE',
  'CULTURE',
  'RECREATION',
  'OUTDOORS',
  'ATTRACTION',
  'DESSERT_BAKERY',
  'FOOD',
  'DRINK',
  'CAFE',
  'EVENT',
  'OTHER',
] as const;

export type ExperienceType = typeof EXPERIENCE_TYPES[number];

const hasAny = (types: Set<string>, values: readonly string[]): boolean =>
  values.some((value) => types.has(value));

export const classifyExperienceType = (candidate: DiscoveryCandidate): ExperienceType => {
  const types = getVerifiedCandidateTypes(candidate);
  if (isEventCandidate(candidate)) {
    if (hasAny(types, ['comedy', 'comedy_show', 'stand_up_comedy'])) return 'COMEDY';
    if (hasAny(types, ['music', 'concert', 'live_music'])) return 'LIVE_MUSIC';
    if (hasAny(types, ['theatre', 'theater', 'performing_arts', 'dance', 'play'])) return 'THEATRE';
    return 'EVENT';
  }
  if (candidate.liveMusic === true || hasAny(types, ['live_music', 'live_music_venue', 'concert_hall'])) return 'LIVE_MUSIC';
  if (hasAny(types, ['comedy', 'comedy_club', 'stand_up_comedy'])) return 'COMEDY';
  if (hasAny(types, ['karaoke', 'karaoke_bar'])) return 'KARAOKE';
  if (hasAny(types, ['darts', 'darts_bar'])) return 'DARTS';
  if (hasAny(types, ['bowling', 'bowling_alley'])) return 'BOWLING';
  if (hasAny(types, ['video_arcade', 'arcade'])) return 'ARCADE';
  if (types.has('escape_room')) return 'ESCAPE_ROOM';
  if (types.has('movie_theater')) return 'CINEMA';
  if (hasAny(types, ['performing_arts_theater', 'theatre', 'theater'])) return 'THEATRE';
  if (hasAny(types, ['museum', 'art_museum', 'history_museum', 'art_gallery', 'gallery', 'cultural_center'])) return 'CULTURE';
  if (hasAny(types, ['amusement_center', 'amusement_park', 'adventure_sports_center', 'activity', 'activities', 'sport', 'sports'])) return 'RECREATION';
  if (hasAny(types, ['hiking_area', 'park', 'city_park', 'national_park', 'state_park', 'botanical_garden', 'garden', 'outdoors', 'walking'])) return 'OUTDOORS';
  if (hasAny(types, ['tourist_attraction', 'cultural_landmark', 'historical_landmark'])) return 'ATTRACTION';
  if (hasAny(types, ['bakery', 'dessert_shop', 'ice_cream_shop', 'candy_store'])) return 'DESSERT_BAKERY';
  if (hasAny(types, ['bar', 'pub', 'night_club', 'cocktail_bar', 'bar_and_grill', 'beer_garden', 'brewpub'])) return 'DRINK';
  if (hasAny(types, ['cafe', 'coffee_shop', 'coffee'])) return 'CAFE';
  if ([...types].some((type) => type === 'restaurant' || type.endsWith('_restaurant')) ||
    hasAny(types, ['meal_takeaway', 'food', 'food_drinks'])) return 'FOOD';
  return 'OTHER';
};

const ACTIONABILITY_BY_TYPE: Readonly<Record<ExperienceType, number>> = {
  LIVE_MUSIC: 0.98,
  COMEDY: 0.98,
  KARAOKE: 0.96,
  DARTS: 0.95,
  BOWLING: 0.94,
  ARCADE: 0.93,
  ESCAPE_ROOM: 0.95,
  CINEMA: 0.9,
  THEATRE: 0.92,
  CULTURE: 0.86,
  RECREATION: 0.9,
  OUTDOORS: 0.78,
  ATTRACTION: 0.82,
  DESSERT_BAKERY: 0.76,
  FOOD: 0.58,
  DRINK: 0.52,
  CAFE: 0.55,
  EVENT: 0.94,
  OTHER: 0.45,
};

const DISTINCTIVENESS_BY_TYPE: Readonly<Record<ExperienceType, number>> = {
  LIVE_MUSIC: 0.94,
  COMEDY: 0.94,
  KARAOKE: 0.9,
  DARTS: 0.88,
  BOWLING: 0.82,
  ARCADE: 0.86,
  ESCAPE_ROOM: 0.92,
  CINEMA: 0.72,
  THEATRE: 0.88,
  CULTURE: 0.86,
  RECREATION: 0.82,
  OUTDOORS: 0.72,
  ATTRACTION: 0.82,
  DESSERT_BAKERY: 0.72,
  FOOD: 0.48,
  DRINK: 0.46,
  CAFE: 0.45,
  EVENT: 0.9,
  OTHER: 0.38,
};

/** Provider-backed category signals only; no venue-name or unsupported popularity inference. */
export const getExperienceActionabilityScore = (candidate: DiscoveryCandidate): number =>
  ACTIONABILITY_BY_TYPE[classifyExperienceType(candidate)];

/** A soft ranking signal, never user-facing copy or a claim that a venue is a hidden gem. */
export const getLocalDistinctivenessScore = (candidate: DiscoveryCandidate): number =>
  DISTINCTIVENESS_BY_TYPE[classifyExperienceType(candidate)];
