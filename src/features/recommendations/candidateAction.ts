import { isEventCandidate, type DiscoveryCandidate, type DiscoveryCandidateKind } from '@/src/types/place';

type CandidateActionDetails = {
  kind?: DiscoveryCandidateKind;
  name?: string;
  category?: string;
  subCategory?: string;
  primaryType?: string;
  types?: string[];
  tags?: string[];
};

const normalizeType = (value: string): string => value
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '_')
  .replace(/^_+|_+$/g, '');

export const getVerifiedCandidateTypes = (candidate: CandidateActionDetails): Set<string> => new Set([
  candidate.primaryType,
  ...(candidate.types ?? []),
  candidate.category,
  candidate.subCategory,
  ...(candidate.tags ?? []),
].filter((value): value is string => Boolean(value?.trim())).map(normalizeType));

const hasAny = (types: Set<string>, values: readonly string[]): boolean => values.some((value) => types.has(value));

const cuisineActions: readonly (readonly [string, string])[] = [
  ['japanese_restaurant', 'Enjoy Japanese cuisine here.'],
  ['italian_restaurant', 'Enjoy Italian cuisine here.'],
  ['thai_restaurant', 'Enjoy Thai cuisine here.'],
  ['indian_restaurant', 'Enjoy Indian cuisine here.'],
  ['mexican_restaurant', 'Enjoy Mexican cuisine here.'],
];

const eventAction = (types: Set<string>): string => {
  if (hasAny(types, ['concert', 'concert_event'])) return 'See this concert.';
  if (hasAny(types, ['exhibition', 'art_exhibition'])) return 'Visit this exhibition.';
  if (hasAny(types, ['performing_arts', 'arts_theatre', 'theatre', 'theater', 'play', 'dance'])) return 'Catch this performance.';
  if (hasAny(types, ['sport', 'sports', 'sporting_event'])) return 'See this sporting event.';
  if (hasAny(types, ['music', 'live_music'])) return 'See this live event.';
  return 'Attend this event.';
};

export const getCandidateActionFromDetails = (candidate: CandidateActionDetails): string => {
  const types = getVerifiedCandidateTypes(candidate);
  if (candidate.kind === 'EVENT') return eventAction(types);

  for (const [type, action] of cuisineActions) {
    if (types.has(type)) return action;
  }
  if (types.has('vegetarian_restaurant')) return 'Try a vegetarian meal here.';
  if (hasAny(types, ['bakery'])) return 'Pick up something from the bakery.';
  if (hasAny(types, ['cafe', 'coffee_shop', 'coffee'])) return 'Stop in for a coffee.';
  if (hasAny(types, ['bar', 'pub', 'night_club', 'bar_and_grill', 'beer_garden', 'brewpub'])) return 'Grab a drink at this bar.';
  if ([...types].some((type) => type === 'restaurant' || type.endsWith('_restaurant')) || types.has('meal_takeaway')) {
    return 'Try a meal at this restaurant.';
  }
  if (hasAny(types, ['art_gallery', 'gallery'])) return 'Browse the gallery.';
  if (hasAny(types, ['museum', 'art_museum', 'history_museum'])) return 'Explore the museum.';
  if (types.has('hiking_area')) return 'Head out for a walk or hike.';
  if (hasAny(types, ['park', 'city_park', 'national_park', 'state_park', 'botanical_garden', 'garden'])) {
    return 'Take a walk through the park.';
  }
  if (hasAny(types, ['outdoors', 'walk', 'walking'])) return 'Take a walk outdoors.';
  if (types.has('movie_theater')) return 'Catch a movie.';
  if (hasAny(types, ['live_music_venue', 'concert_hall', 'philharmonic_hall'])) return 'Check out live music at the venue.';
  if (types.has('performing_arts_theater')) return 'Catch a performance at the theatre.';
  if (types.has('escape_room') || /\bescape\s+room\b/i.test(candidate.name ?? '')) return 'Solve an escape room.';
  if (hasAny(types, ['amusement_center', 'amusement_park', 'adventure_sports_center', 'indoor_playground', 'video_arcade'])) {
    return 'Try an activity at this entertainment venue.';
  }
  if (hasAny(types, ['shopping_mall', 'store'])) return 'Browse the shops.';
  if (hasAny(types, ['tourist_attraction', 'cultural_landmark', 'historical_landmark'])) return 'Explore this local attraction.';
  if (types.has('culture')) return 'Explore this cultural spot.';
  if (hasAny(types, ['food', 'food_drinks'])) return 'Try something to eat here.';
  return candidate.kind === 'ACTIVITY' ? 'Try an activity here.' : 'Explore this place.';
};

export const getCandidateAction = (candidate: DiscoveryCandidate): string => getCandidateActionFromDetails({
  kind: isEventCandidate(candidate) ? 'EVENT' : candidate.kind,
  name: candidate.name,
  category: candidate.category,
  subCategory: candidate.subCategory,
  primaryType: candidate.primaryType,
  types: candidate.types,
  tags: candidate.tags,
});
