import { getVerifiedCandidateTypes } from '@/src/features/recommendations/candidateAction';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';

export const CANDIDATE_MAP_ICONS = [
  'restaurant',
  'wine',
  'cafe',
  'color-palette',
  'film',
  'musical-notes',
  'leaf',
  'game-controller',
  'bag-handle',
  'camera',
  'calendar',
  'location',
] as const;

export type CandidateMapIcon = typeof CANDIDATE_MAP_ICONS[number];

export type CandidateMapFamily = 'food_drink' | 'activity' | 'culture' | 'outdoors' | 'event' | 'place';

const hasAny = (types: Set<string>, values: readonly string[]): boolean => values.some((value) => types.has(value));
const hasRestaurantType = (types: Set<string>): boolean =>
  [...types].some((type) => type === 'restaurant' || type.endsWith('_restaurant'));

export const getCandidateMapPresentation = (
  candidate: DiscoveryCandidate,
): { icon: CandidateMapIcon; family: CandidateMapFamily } => {
  if (isEventCandidate(candidate)) return { icon: 'calendar', family: 'event' };
  const types = getVerifiedCandidateTypes(candidate);

  if (hasAny(types, ['bakery', 'cafe', 'coffee_shop', 'coffee'])) return { icon: 'cafe', family: 'food_drink' };
  if (hasAny(types, ['bar', 'pub', 'night_club', 'bar_and_grill', 'beer_garden', 'brewpub'])) {
    return { icon: 'wine', family: 'food_drink' };
  }
  if (hasRestaurantType(types) || hasAny(types, ['meal_takeaway', 'food', 'food_drinks'])) return { icon: 'restaurant', family: 'food_drink' };
  if (hasAny(types, ['museum', 'art_museum', 'history_museum', 'art_gallery', 'gallery', 'cultural_center', 'culture'])) {
    return { icon: 'color-palette', family: 'culture' };
  }
  if (types.has('movie_theater')) return { icon: 'film', family: 'activity' };
  if (hasAny(types, ['performing_arts_theater', 'concert_hall', 'live_music_venue', 'philharmonic_hall'])) {
    return { icon: 'musical-notes', family: 'activity' };
  }
  if (hasAny(types, ['park', 'city_park', 'national_park', 'state_park', 'botanical_garden', 'garden', 'hiking_area', 'outdoors', 'walk', 'walking'])) {
    return { icon: 'leaf', family: 'outdoors' };
  }
  if (hasAny(types, ['amusement_center', 'amusement_park', 'adventure_sports_center', 'indoor_playground', 'video_arcade', 'escape_room', 'activity', 'activities', 'entertainment'])) {
    return { icon: 'game-controller', family: 'activity' };
  }
  if (hasAny(types, ['shopping_mall', 'store'])) return { icon: 'bag-handle', family: 'place' };
  if (hasAny(types, ['tourist_attraction', 'cultural_landmark', 'historical_landmark'])) {
    return { icon: 'camera', family: 'place' };
  }
  return { icon: 'location', family: candidate.kind === 'ACTIVITY' ? 'activity' : 'place' };
};

export const getCandidateMapIcon = (candidate: DiscoveryCandidate): CandidateMapIcon =>
  getCandidateMapPresentation(candidate).icon;
