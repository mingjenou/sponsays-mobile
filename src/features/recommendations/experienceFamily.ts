import { getVerifiedCandidateTypes } from '@/src/features/recommendations/candidateAction';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';

export const EXPERIENCE_FAMILIES = [
  'FOOD',
  'DESSERT_BAKERY',
  'CAFE',
  'DRINK_NIGHTLIFE',
  'LIVE_ENTERTAINMENT',
  'INTERACTIVE_ACTIVITY',
  'CINEMA',
  'CULTURE',
  'OUTDOORS',
  'ATTRACTION',
  'EVENT',
  'OTHER',
] as const;

export type ExperienceFamily = typeof EXPERIENCE_FAMILIES[number];

const hasAny = (types: Set<string>, values: readonly string[]): boolean =>
  values.some((value) => types.has(value));

export const classifyExperienceFamily = (candidate: DiscoveryCandidate): ExperienceFamily => {
  if (isEventCandidate(candidate)) return 'EVENT';
  const types = getVerifiedCandidateTypes(candidate);

  if (hasAny(types, ['bakery', 'dessert_shop', 'ice_cream_shop', 'candy_store'])) return 'DESSERT_BAKERY';
  if (hasAny(types, ['cafe', 'coffee_shop', 'coffee'])) return 'CAFE';
  if (hasAny(types, ['movie_theater'])) return 'CINEMA';
  if (hasAny(types, ['live_music', 'live_music_venue', 'comedy', 'comedy_club', 'performing_arts_theater', 'concert_hall', 'theatre', 'theater'])) return 'LIVE_ENTERTAINMENT';
  if (hasAny(types, ['karaoke', 'karaoke_bar', 'darts', 'darts_bar', 'bowling', 'bowling_alley', 'amusement_center', 'amusement_park', 'video_arcade', 'escape_room', 'entertainment', 'sport', 'sports', 'gym', 'adventure_sports_center', 'activity', 'activities'])) return 'INTERACTIVE_ACTIVITY';
  if (hasAny(types, ['bar', 'pub', 'night_club', 'cocktail_bar', 'bar_and_grill', 'beer_garden', 'brewpub'])) return 'DRINK_NIGHTLIFE';
  if ([...types].some((type) => type === 'restaurant' || type.endsWith('_restaurant')) ||
    hasAny(types, ['meal_takeaway', 'food', 'food_drinks'])) return 'FOOD';
  if (hasAny(types, ['museum', 'art_museum', 'history_museum', 'art_gallery', 'gallery', 'cultural_center', 'culture'])) return 'CULTURE';
  if (hasAny(types, ['hiking_area', 'park', 'city_park', 'national_park', 'state_park', 'botanical_garden', 'garden', 'beach', 'outdoors', 'walk', 'walking', 'trail'])) return 'OUTDOORS';
  if (hasAny(types, ['tourist_attraction', 'cultural_landmark', 'historical_landmark'])) return 'ATTRACTION';
  return 'OTHER';
};

export const countExperienceFamilies = (
  candidates: readonly DiscoveryCandidate[],
): Record<ExperienceFamily, number> => {
  const counts = Object.fromEntries(EXPERIENCE_FAMILIES.map((family) => [family, 0])) as Record<ExperienceFamily, number>;
  candidates.forEach((candidate) => { counts[classifyExperienceFamily(candidate)] += 1; });
  return counts;
};
