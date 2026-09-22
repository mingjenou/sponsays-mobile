import { isEventCandidate, type DiscoveryCandidate, type DiscoveryCandidateKind } from '@/src/types/place';
import {
  getVerifiedProviderPlaceTypes,
  isNonExperientialPlace,
} from '@/src/features/discovery/explorationSuitability';

type CandidateActionDetails = {
  kind?: DiscoveryCandidateKind;
  name?: string;
  category?: string;
  subCategory?: string;
  primaryType?: string;
  primaryTypeDisplayName?: string;
  providerTypeLabel?: string;
  types?: string[];
  tags?: string[];
  eventSegment?: string;
  eventGenre?: string;
  eventSubGenre?: string;
};

const normalizeType = (value: string): string => value
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '_')
  .replace(/^_+|_+$/g, '');

export const getVerifiedCandidateTypes = (candidate: CandidateActionDetails): Set<string> => new Set([
  candidate.primaryType,
  candidate.primaryTypeDisplayName,
  candidate.providerTypeLabel,
  ...(candidate.types ?? []),
  candidate.category,
  candidate.subCategory,
  candidate.eventSubGenre,
  candidate.eventGenre,
  candidate.eventSegment,
  ...(candidate.tags ?? []),
].filter((value): value is string => Boolean(value?.trim())).map(normalizeType));

const hasAny = (types: Set<string>, values: readonly string[]): boolean => values.some((value) => types.has(value));

const cuisineActions: readonly (readonly [string, string])[] = [
  ['japanese_restaurant', 'Enjoy Japanese food here.'],
  ['italian_restaurant', 'Enjoy Italian food here.'],
  ['thai_restaurant', 'Enjoy Thai food here.'],
  ['indian_restaurant', 'Enjoy Indian food here.'],
  ['mexican_restaurant', 'Enjoy Mexican food here.'],
];

const eventAction = (types: Set<string>): string => {
  if (hasAny(types, ['comedy', 'comedy_show', 'stand_up_comedy'])) return 'Catch this comedy show.';
  if (hasAny(types, ['musical', 'musical_theatre', 'musical_theater'])) return 'See this musical.';
  if (hasAny(types, ['basketball'])) return 'Watch this basketball game.';
  if (hasAny(types, ['football', 'soccer'])) return 'Catch this football match.';
  if (hasAny(types, ['rock'])) return 'Catch a live rock show.';
  if (hasAny(types, ['jazz'])) return 'See this jazz performance.';
  if (hasAny(types, ['concert', 'concert_event'])) return 'See this concert.';
  if (hasAny(types, ['exhibition', 'art_exhibition'])) return 'Visit this exhibition.';
  if (hasAny(types, ['performing_arts', 'arts_theatre', 'arts_theater', 'theatre', 'theater', 'play', 'dance'])) return 'See this theatre performance.';
  if (hasAny(types, ['sport', 'sports', 'sporting_event'])) return 'Watch this live sporting event.';
  if (hasAny(types, ['music', 'live_music'])) return 'See this live music performance.';
  return 'Catch this event.';
};

export const getCandidateActionFromDetails = (candidate: CandidateActionDetails): string => {
  const types = getVerifiedCandidateTypes(candidate);
  if (candidate.kind === 'EVENT') return eventAction(types);
  if (isNonExperientialPlace(candidate)) return 'Explore this place.';
  const verifiedPlaceTypes = getVerifiedProviderPlaceTypes(candidate);

  // A bakery may also carry restaurant/café types. Keep its primary experience
  // visible instead of turning a bakery result into an assumed meal.
  if (verifiedPlaceTypes.has('bakery')) return 'Stop by this bakery.';
  for (const [type, action] of cuisineActions) {
    if (verifiedPlaceTypes.has(type)) return action;
  }
  if (verifiedPlaceTypes.has('vegetarian_restaurant')) return 'Try a vegetarian meal here.';
  if (hasAny(verifiedPlaceTypes, ['cafe', 'coffee_shop'])) return 'Stop in for a coffee.';
  if (verifiedPlaceTypes.has('cocktail_bar')) return 'Grab a cocktail here.';
  if (hasAny(verifiedPlaceTypes, ['bar', 'pub', 'night_club', 'bar_and_grill', 'beer_garden', 'brewpub'])) return 'Grab a drink here.';
  if ([...verifiedPlaceTypes].some((type) => type === 'restaurant' || type.endsWith('_restaurant')) || verifiedPlaceTypes.has('meal_takeaway')) {
    return 'Try a meal here.';
  }
  if (hasAny(types, ['art_gallery', 'gallery'])) return 'Browse the gallery.';
  if (hasAny(types, ['museum', 'art_museum', 'history_museum'])) return 'Explore the museum.';
  if (types.has('hiking_area')) return 'Head out for a walk or hike.';
  if (hasAny(types, ['botanical_garden', 'botanic_garden', 'garden'])) return 'Explore the gardens.';
  if (hasAny(types, ['park', 'city_park', 'national_park', 'state_park'])) {
    return 'Take a walk through the park.';
  }
  if (hasAny(types, ['outdoors', 'walk', 'walking'])) return 'Take a walk outdoors.';
  if (types.has('movie_theater')) return 'Catch a movie.';
  if (hasAny(types, ['live_music_venue', 'concert_hall', 'philharmonic_hall'])) return 'Check out live music at the venue.';
  if (types.has('performing_arts_theater')) return 'Catch a performance at the theatre.';
  if (types.has('escape_room')) return 'Take on an escape room.';
  if (hasAny(types, ['amusement_center', 'amusement_park', 'adventure_sports_center', 'indoor_playground', 'video_arcade'])) {
    return 'Try an activity at this entertainment venue.';
  }
  if (hasAny(types, ['shopping_mall', 'store'])) return 'Browse the shops.';
  if (hasAny(types, ['tourist_attraction', 'cultural_landmark', 'historical_landmark'])) return 'Explore this local attraction.';
  if (types.has('culture')) return 'Explore this cultural spot.';
  return candidate.kind === 'ACTIVITY' ? 'Try an activity here.' : 'Explore this place.';
};

export const getCandidateAction = (candidate: DiscoveryCandidate): string => getCandidateActionFromDetails({
  kind: isEventCandidate(candidate) ? 'EVENT' : candidate.kind,
  name: candidate.name,
  category: candidate.category,
  subCategory: candidate.subCategory,
  primaryType: candidate.primaryType,
  primaryTypeDisplayName: candidate.primaryTypeDisplayName,
  providerTypeLabel: candidate.providerTypeLabel,
  types: candidate.types,
  tags: candidate.tags,
  eventSegment: isEventCandidate(candidate) ? candidate.eventSegment : undefined,
  eventGenre: isEventCandidate(candidate) ? candidate.eventGenre : undefined,
  eventSubGenre: isEventCandidate(candidate) ? candidate.eventSubGenre : undefined,
});
