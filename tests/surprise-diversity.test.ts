import assert from 'node:assert/strict';
import test from 'node:test';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import { DEFAULT_DISCOVERY_FILTERS } from '../src/features/discovery/options';
import {
  interleaveNearbyCandidateGroups,
  normalizeGoogleNearbyResponses,
} from '../src/features/discovery/nearbyPlaces';
import {
  classifyExperienceFamily,
  countExperienceFamilies,
  type ExperienceFamily,
} from '../src/features/recommendations/experienceFamily';
import { makeRecommendation, type RecommendationContext } from '../src/features/recommendations/engine';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const filters = { ...DEFAULT_DISCOVERY_FILTERS, timeMode: 'FUTURE' as const };
const place = (id: string, primaryType?: string, tags: string[] = []): PlaceCandidate => ({
  id,
  provider: 'google_places',
  providerId: id,
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: id,
  primaryType,
  types: primaryType ? [primaryType] : [],
  category: primaryType,
  latitude: -34.92,
  longitude: 138.61,
  distanceKm: 1,
  rating: 4.6,
  userRatingCount: 400,
  tags,
});
const event: EventCandidate = {
  id: 'event', provider: 'ticketmaster', providerId: 'event', source: 'ticketmaster_discovery',
  kind: 'EVENT', name: 'Concert', category: 'Music', latitude: -34.92, longitude: 138.61,
  distanceKm: 1, tags: ['music'], startsAt: '2030-08-20T10:00:00.000Z',
  endsAt: '2030-08-20T12:00:00.000Z', opportunityScarcity: 0.8,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
};
const context = (
  query = '',
  recentRecommendationFamilies: ExperienceFamily[] = [],
  rejectedPlaceIds: string[] = [],
): RecommendationContext => ({
  discoveryIntent: createDiscoveryIntent(query, filters),
  interests: [], maximumDistanceKm: 15, requestedDateTime: '2030-08-20T09:00:00.000Z',
  timeMode: 'FUTURE', partySize: 'two', rejectedPlaceIds, recentRecommendationFamilies,
});
const seededRandom = (seed: number): (() => number) => {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
};

test('candidate family classifier covers representative verified types', () => {
  const cases: [PlaceCandidate | EventCandidate, ExperienceFamily][] = [
    [place('restaurant', 'restaurant'), 'FOOD'],
    [place('bar', 'bar'), 'DRINK'],
    [place('cafe', 'cafe'), 'CAFE'],
    [place('museum', 'museum'), 'CULTURE'],
    [place('gallery', 'art_gallery'), 'CULTURE'],
    [place('cinema', 'movie_theater'), 'ENTERTAINMENT'],
    [place('park', 'park'), 'OUTDOORS'],
    [place('hike', 'hiking_area'), 'ACTIVE'],
    [place('games', 'amusement_center'), 'ENTERTAINMENT'],
    [place('attraction', 'tourist_attraction'), 'ATTRACTION'],
    [event, 'EVENT'],
    [place('unknown'), 'OTHER'],
  ];
  cases.forEach(([candidate, expected]) => assert.equal(classifyExperienceFamily(candidate), expected));
  assert.equal(countExperienceFamilies(cases.map(([candidate]) => candidate)).EVENT, 1);
});

test('controlled seeds produce multiple families for a mixed Empty Surprise pool', () => {
  const candidates = [
    place('food', 'restaurant'), place('drink', 'bar'), place('coffee', 'cafe'),
    place('culture', 'museum'), place('outdoors', 'park'), place('active', 'hiking_area'), event,
  ];
  const families = new Set(
    Array.from({ length: 20 }, (_, seed) =>
      makeRecommendation(candidates, context(), seededRandom(seed + 1))?.recommendationFamily),
  );
  families.delete(undefined);
  assert.ok(families.size >= 4, `expected broad family variety, received ${[...families].join(', ')}`);
});

test('Empty Surprise replacement prefers another family but falls back when only one remains', () => {
  const outdoors = place('park', 'park');
  const food = place('meal', 'restaurant');
  const replacement = makeRecommendation(
    [outdoors, food],
    context('', ['OUTDOORS'], [outdoors.providerId]),
    () => 0,
  );
  assert.equal(replacement?.recommendationFamily, 'FOOD');

  const fallback = makeRecommendation([place('trail', 'park')], context('', ['OUTDOORS']), () => 0);
  assert.equal(fallback?.recommendationFamily, 'OUTDOORS');
});

test('typed museum intent remains focused instead of invoking Empty Surprise diversity', () => {
  const museum = place('museum-result', 'museum', ['culture']);
  const restaurant = { ...place('restaurant-result', 'restaurant', ['food']), rating: 5, userRatingCount: 20_000 };
  const result = makeRecommendation([restaurant, museum], context('museum'), () => 0);
  assert.equal(result?.place.providerId, museum.providerId);
  assert.equal(result?.recommendationFamily, 'CULTURE');
});

test('bounded Nearby normalization round-robins healthy provider groups before truncation', () => {
  const groups = [
    [place('food-1', 'restaurant'), place('food-2', 'restaurant'), place('food-3', 'restaurant')],
    [place('culture-1', 'museum'), place('culture-2', 'museum')],
    [place('active-1', 'hiking_area'), place('active-2', 'hiking_area')],
  ];
  assert.deepEqual(
    interleaveNearbyCandidateGroups(groups).slice(0, 6).map((candidate) => candidate.id),
    ['food-1', 'culture-1', 'active-1', 'food-2', 'culture-2', 'active-2'],
  );

  const payloads = groups.map((group) => ({ places: group.map((candidate) => ({
    id: candidate.id,
    displayName: { text: candidate.name },
    location: { latitude: candidate.latitude, longitude: candidate.longitude },
    primaryType: candidate.primaryType,
    types: candidate.types,
    currentOpeningHours: { openNow: true },
  })) }));
  const normalized = normalizeGoogleNearbyResponses(payloads, {
    latitude: -34.92, longitude: 138.61, maxCandidates: 6, requireConfirmedOpenNow: true,
  });
  assert.deepEqual(
    normalized.candidates.map((candidate) => classifyExperienceFamily(candidate)),
    ['FOOD', 'CULTURE', 'ACTIVE', 'FOOD', 'CULTURE', 'ACTIVE'],
  );
});
