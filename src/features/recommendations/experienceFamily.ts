import { getVerifiedCandidateTypes } from '@/src/features/recommendations/candidateAction';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';

export const EXPERIENCE_FAMILIES = [
  'FOOD',
  'DRINK',
  'CAFE',
  'CULTURE',
  'ENTERTAINMENT',
  'ACTIVE',
  'OUTDOORS',
  'ATTRACTION',
  'EVENT',
  'SHOPPING',
  'OTHER',
] as const;

export type ExperienceFamily = typeof EXPERIENCE_FAMILIES[number];

const hasAny = (types: Set<string>, values: readonly string[]): boolean =>
  values.some((value) => types.has(value));

export const classifyExperienceFamily = (candidate: DiscoveryCandidate): ExperienceFamily => {
  if (isEventCandidate(candidate)) return 'EVENT';
  const types = getVerifiedCandidateTypes(candidate);

  if (hasAny(types, ['cafe', 'coffee_shop', 'coffee', 'bakery'])) return 'CAFE';
  if (hasAny(types, ['live_music', 'live_music_venue', 'comedy', 'comedy_club', 'karaoke', 'karaoke_bar', 'darts', 'darts_bar', 'bowling', 'bowling_alley', 'movie_theater', 'performing_arts_theater', 'concert_hall', 'amusement_center', 'amusement_park', 'video_arcade', 'escape_room', 'entertainment'])) return 'ENTERTAINMENT';
  if (hasAny(types, ['bar', 'pub', 'night_club', 'bar_and_grill', 'beer_garden', 'brewpub'])) return 'DRINK';
  if ([...types].some((type) => type === 'restaurant' || type.endsWith('_restaurant')) ||
    hasAny(types, ['meal_takeaway', 'food', 'food_drinks'])) return 'FOOD';
  if (hasAny(types, ['museum', 'art_museum', 'history_museum', 'art_gallery', 'gallery', 'cultural_center', 'culture'])) return 'CULTURE';
  if (hasAny(types, ['hiking_area', 'sport', 'sports', 'gym', 'adventure_sports_center', 'activity', 'activities'])) return 'ACTIVE';
  if (hasAny(types, ['park', 'city_park', 'national_park', 'state_park', 'botanical_garden', 'garden', 'outdoors', 'walk', 'walking'])) return 'OUTDOORS';
  if (hasAny(types, ['tourist_attraction', 'cultural_landmark', 'historical_landmark'])) return 'ATTRACTION';
  if (hasAny(types, ['shopping_mall', 'store', 'shopping'])) return 'SHOPPING';
  return 'OTHER';
};

export const countExperienceFamilies = (
  candidates: readonly DiscoveryCandidate[],
): Record<ExperienceFamily, number> => {
  const counts = Object.fromEntries(EXPERIENCE_FAMILIES.map((family) => [family, 0])) as Record<ExperienceFamily, number>;
  candidates.forEach((candidate) => { counts[classifyExperienceFamily(candidate)] += 1; });
  return counts;
};
