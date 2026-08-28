import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import { DEFAULT_DISCOVERY_FILTERS } from '../src/features/discovery/options';
import {
  BROAD_NEARBY_GROUPS,
  balanceNearbyCandidateTypes,
  buildBroadNearbySearches,
  interleaveNearbyCandidateGroups,
  normalizeGoogleNearbyResponses,
} from '../src/features/discovery/nearbyPlaces';
import {
  classifyDistanceBand,
  getDoSearchRadiusMeters,
} from '../src/features/recommendations/distanceStrategy';
import {
  classifyExperienceFamily,
  countExperienceFamilies,
  type ExperienceFamily,
} from '../src/features/recommendations/experienceFamily';
import {
  getEmptySurpriseDiagnostics,
  makeRecommendation,
  type RecommendationContext,
} from '../src/features/recommendations/engine';
import { scoreCandidate } from '../src/features/recommendations/engine/scoring';
import { SPONTANEOUS_CONFIG } from '../src/features/recommendations/engine/weights';
import { classifyExperienceType } from '../src/features/recommendations/experienceQuality';
import {
  createRecommendationHistoryEntry,
  type RecommendationHistoryEntry,
} from '../src/features/recommendations/recommendationHistory';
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
  regularOpeningPeriods: [{ open: { day: 0, hour: 0, minute: 0 } }],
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
  recentRecommendations: RecommendationHistoryEntry[] = [],
  rejectedPlaceIds: string[] = [],
  hardMaximumDistanceKm?: number,
): RecommendationContext => ({
  discoveryIntent: createDiscoveryIntent(query, filters),
  interests: [], maximumDistanceKm: 20, requestedDateTime: '2030-08-20T09:00:00.000Z',
  timeMode: 'FUTURE', timeZone: 'Australia/Adelaide', partySize: 'two', rejectedPlaceIds, recentRecommendations,
  ...(hardMaximumDistanceKm === undefined ? {} : { hardMaximumDistanceKm }),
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
    [place('bar', 'bar'), 'DRINK_NIGHTLIFE'],
    [place('cafe', 'cafe'), 'CAFE'],
    [place('museum', 'museum'), 'CULTURE'],
    [place('gallery', 'art_gallery'), 'CULTURE'],
    [place('cinema', 'movie_theater'), 'CINEMA'],
    [place('park', 'park'), 'OUTDOORS'],
    [place('hike', 'hiking_area'), 'OUTDOORS'],
    [place('games', 'amusement_center'), 'INTERACTIVE_ACTIVITY'],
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
    context('', [createRecommendationHistoryEntry(outdoors)], [outdoors.providerId]),
    () => 0.5,
  );
  assert.equal(replacement?.recommendationFamily, 'FOOD');

  const fallback = makeRecommendation(
    [place('trail', 'park')],
    context('', [createRecommendationHistoryEntry(outdoors)]),
    () => 0,
  );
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
    ['FOOD', 'CULTURE', 'OUTDOORS', 'FOOD', 'CULTURE', 'OUTDOORS'],
  );
});

test('restaurant volume cannot remove a bakery returned by the balanced bounded group', () => {
  const restaurantGroup = Array.from({ length: 12 }, (_, index) => place(`restaurant-${index}`, 'restaurant'));
  const bakeryGroup = [place('all-hours-bakery', 'bakery')];
  const cultureGroup = [place('museum-result', 'museum')];
  const payloads = [restaurantGroup, bakeryGroup, cultureGroup].map((group) => ({
    places: group.map((candidate) => ({
      id: candidate.id,
      displayName: { text: candidate.name },
      location: { latitude: candidate.latitude, longitude: candidate.longitude },
      primaryType: candidate.primaryType,
      types: candidate.types,
      currentOpeningHours: { openNow: true, periods: [{ open: { day: 0, hour: 0, minute: 0 } }] },
      regularOpeningHours: { periods: [{ open: { day: 0, hour: 0, minute: 0 } }] },
    })),
  }));
  const normalized = normalizeGoogleNearbyResponses(payloads, {
    latitude: -34.92,
    longitude: 138.61,
    maxCandidates: 3,
    requireConfirmedOpenNow: true,
  });
  assert.deepEqual(normalized.candidates.map(({ id }) => id), ['restaurant-0', 'all-hours-bakery', 'museum-result']);
  const bakeryProviderGroup = BROAD_NEARBY_GROUPS.find((group) =>
    Array.from<string>(group).includes('bakery'));
  assert.equal(Array.from<string>(bakeryProviderGroup ?? []).includes('restaurant'), false);
});

test('one mixed provider response is balanced by meaningful place type before global truncation', () => {
  const providerGroup = [
    ...Array.from({ length: 10 }, (_, index) => place(`cafe-${index}`, 'cafe')),
    place('bakery-balanced', 'bakery'),
    place('bar-balanced', 'bar'),
    place('cinema-balanced', 'movie_theater'),
  ];
  const balanced = balanceNearbyCandidateTypes(providerGroup).slice(0, 4);
  assert.deepEqual(balanced.map(({ id }) => id), [
    'cafe-0',
    'bakery-balanced',
    'bar-balanced',
    'cinema-balanced',
  ]);
});

test('shared spontaneous configuration expands empty and hiking Do discovery without changing call count', () => {
  assert.equal(getDoSearchRadiusMeters(''), SPONTANEOUS_CONFIG.spontaneousSearchRadiusMeters);
  assert.equal(getDoSearchRadiusMeters('hike'), SPONTANEOUS_CONFIG.adventureSearchRadiusMeters);
  assert.equal(getDoSearchRadiusMeters('coffee'), SPONTANEOUS_CONFIG.extendedSearchRadiusMeters);
  assert.equal(SPONTANEOUS_CONFIG.spontaneousSearchRadiusMeters, 20_000);
  assert.equal(SPONTANEOUS_CONFIG.emptySurprisePoolSize, 20);
  const searches = buildBroadNearbySearches({
    latitude: -34.92,
    longitude: 138.61,
    radiusMeters: getDoSearchRadiusMeters(''),
    maxCandidates: 20,
  });
  assert.equal(searches.length, 3);
  assert.ok(searches.every((search) =>
    search.locationRestriction.circle.radius === SPONTANEOUS_CONFIG.spontaneousSearchRadiusMeters));
});

test('distance bands classify near, local, further, and adventure candidates centrally', () => {
  assert.equal(classifyDistanceBand(0.3), 'NEAR');
  assert.equal(classifyDistanceBand(4), 'LOCAL');
  assert.equal(classifyDistanceBand(7), 'FURTHER');
  assert.equal(classifyDistanceBand(14), 'ADVENTURE');
  assert.equal(classifyDistanceBand(undefined), 'UNKNOWN');
});

test('farther activities retain meaningful Empty Surprise selection probability', () => {
  const candidates = [
    { ...place('near-cafe', 'cafe'), distanceKm: 0.3 },
    { ...place('museum-4km', 'museum'), kind: 'ACTIVITY' as const, distanceKm: 4 },
    { ...place('activity-6km', 'amusement_center'), kind: 'ACTIVITY' as const, distanceKm: 6 },
  ];
  const selected = Array.from({ length: 80 }, (_, seed) =>
    makeRecommendation(candidates, context(), seededRandom(seed + 1))?.place.providerId);
  const fartherSelections = selected.filter((id) => id === 'museum-4km' || id === 'activity-6km').length;
  assert.ok(fartherSelections >= 20, `expected meaningful farther selection, received ${fartherSelections}/80`);
});

test('distance is modest enough for a scarce quality event at 7 km to beat an ordinary near place', () => {
  const ordinary = { ...place('ordinary-near', 'park'), distanceKm: 0.5, rating: 3.5, userRatingCount: 20 };
  const scarce = { ...event, distanceKm: 7, opportunityScarcity: 0.95 };
  const ordinaryScore = scoreCandidate(ordinary, context(), () => 0.5).score;
  const scarceScore = scoreCandidate(scarce, context(), () => 0.5).score;
  assert.ok(scarceScore > ordinaryScore, `${scarceScore} should beat ${ordinaryScore}`);
});

test('an explicit hard distance limit excludes farther candidates before diversity sampling', () => {
  const near = { ...place('near', 'cafe'), distanceKm: 1 };
  const far = { ...place('far', 'museum'), distanceKm: 7 };
  const result = makeRecommendation([near, far], context('', [], [], 5), () => 0.99);
  assert.equal(result?.place.providerId, near.providerId);
});

test('session history produces family, kind, and distance-band variation without exact repeats', () => {
  const candidates = [
    { ...place('near-food', 'restaurant'), distanceKm: 0.5 },
    { ...place('local-culture', 'museum'), kind: 'ACTIVITY' as const, distanceKm: 4 },
    { ...place('further-active', 'hiking_area'), kind: 'ACTIVITY' as const, distanceKm: 7 },
    { ...place('adventure-attraction', 'tourist_attraction'), kind: 'ACTIVITY' as const, distanceKm: 14 },
    { ...event, providerId: 'event-unique', id: 'event-unique', distanceKm: 6 },
  ];
  const history: RecommendationHistoryEntry[] = [];
  const rejected: string[] = [];
  const families = new Set<ExperienceFamily>();
  const bands = new Set<string>();
  const kinds = new Set<string>();
  for (let index = 0; index < candidates.length; index += 1) {
    const result = makeRecommendation(candidates, context('', history, rejected), seededRandom(index + 11));
    assert.ok(result);
    rejected.push(result.place.providerId);
    history.push(createRecommendationHistoryEntry(result.place));
    families.add(result.recommendationFamily);
    bands.add(classifyDistanceBand(result.place.distanceKm));
    kinds.add(result.place.kind ?? 'PLACE');
  }
  assert.equal(new Set(rejected).size, rejected.length);
  assert.ok(families.size >= 4);
  assert.ok(bands.size >= 3);
  assert.ok(kinds.size >= 2);
});

test('twenty-candidate session produces nine unique and type-diverse recommendations without explicit rejection IDs', () => {
  const types = [
    'restaurant', 'bar', 'cafe', 'museum', 'park', 'hiking_area', 'amusement_center',
    'tourist_attraction', 'bakery', 'movie_theater', 'karaoke_bar', 'bowling_alley',
    'video_arcade', 'escape_room', 'art_gallery', 'performing_arts_theater',
    'live_music_venue', 'cocktail_bar', 'dessert_shop', 'botanical_garden',
  ];
  const candidates = types.map((type, index) => place(`session-${index}`, type));
  const history: RecommendationHistoryEntry[] = [];
  const identities: string[] = [];
  const experienceTypes: string[] = [];
  for (let index = 0; index < 9; index += 1) {
    const result = makeRecommendation(candidates, context('', history), seededRandom(index + 41));
    assert.ok(result);
    identities.push(`${result.place.provider}:${result.place.providerId}`);
    experienceTypes.push(classifyExperienceType(result.place));
    history.push(createRecommendationHistoryEntry(result.place));
  }
  assert.equal(new Set(identities).size, 9);
  assert.ok(new Set(experienceTypes).size >= 6, `expected type variety, received ${experienceTypes.join(', ')}`);
  for (let index = 1; index < experienceTypes.length; index += 1) {
    assert.notEqual(experienceTypes[index], experienceTypes[index - 1]);
  }
});

test('small Empty Surprise pool shows each candidate once before returning no result', () => {
  const candidates = [place('small-food', 'restaurant'), place('small-cafe', 'cafe'), place('small-park', 'park')];
  const history: RecommendationHistoryEntry[] = [];
  const shown: string[] = [];
  for (let index = 0; index < candidates.length; index += 1) {
    const result = makeRecommendation(candidates, context('', history), seededRandom(index + 81));
    assert.ok(result);
    shown.push(result.place.providerId);
    history.push(createRecommendationHistoryEntry(result.place));
  }
  assert.equal(new Set(shown).size, 3);
  assert.equal(makeRecommendation(candidates, context('', history), () => 0.5), undefined);
});

test('event scarcity adds a measurable boost without forcing every event selection', () => {
  const lowScarcity = scoreCandidate({ ...event, opportunityScarcity: 0.1 }, context(), () => 0.4).score;
  const highScarcity = scoreCandidate({ ...event, opportunityScarcity: 0.9 }, context(), () => 0.4).score;
  assert.ok(highScarcity > lowScarcity);
  assert.ok(highScarcity - lowScarcity >= 0.1);
});

test('typed coffee remains intent-focused even when a distant non-cafe is more novel', () => {
  const cafe = { ...place('coffee-near', 'cafe', ['coffee']), distanceKm: 1, rating: 4 };
  const museum = { ...place('museum-far', 'museum', ['culture', 'hidden gems']), distanceKm: 8, rating: 5 };
  const results = Array.from({ length: 20 }, (_, seed) =>
    makeRecommendation([museum, cafe], context('coffee'), seededRandom(seed + 1))?.place.providerId);
  assert.deepEqual(new Set(results), new Set([cafe.providerId]));
});

test('Empty Surprise diagnostics include family, distance, kind, scarcity, and replacement history', () => {
  const selected = makeRecommendation([event], context(), () => 0.5)!;
  const diagnostics = getEmptySurpriseDiagnostics([event], context(), selected, 2, 5)!;
  assert.equal(diagnostics.rawCandidateCount, 5);
  assert.equal(diagnostics.eventCount, 1);
  assert.equal(diagnostics.limitedTimeCount, 1);
  assert.equal(diagnostics.recommendation_family, 'EVENT');
  assert.equal(diagnostics.distance_band, 'NEAR');
  assert.equal(diagnostics.candidate_kind, 'EVENT');
  assert.equal(diagnostics.replacement_index, 2);
});

test('Around Me keeps viewport-local radius while Do uses the wider configured universe', async () => {
  const directory = dirname(fileURLToPath(import.meta.url));
  const [doScreen, aroundScreen, acquisition] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/aroundMeAcquisition.ts'), 'utf8'),
  ]);
  assert.match(doScreen, /getDoProviderSearchRadiusMeters\(query, activeFilters\.timeMode\)/);
  assert.match(aroundScreen, /acquireAroundMeViewport\(\{/);
  assert.match(acquisition, /toNearbyViewportRequest\(viewport\)/);
  assert.doesNotMatch(aroundScreen, /getDoSearchRadiusMeters/);
});
