import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import { normalizeGoogleTextSearchResponse } from '../src/features/discovery/googlePlaces';
import {
  isGooglePlacePhotoResourceName,
  selectGooglePlacePhoto,
} from '../src/features/discovery/placePhoto';
import { selectTicketmasterImage } from '../src/features/discovery/ticketmaster';
import { DEFAULT_DISCOVERY_FILTERS } from '../src/features/discovery/options';
import { buildEligibleCandidatePool } from '../src/features/recommendations/eligibility';
import {
  getEmptySurpriseSamplingDistribution,
} from '../src/features/recommendations/engine/sampling';
import { makeRecommendation, type RecommendationContext } from '../src/features/recommendations/engine';
import { scoreCandidate } from '../src/features/recommendations/engine/scoring';
import { RESULT_CONTROL_DEFAULTS } from '../src/features/recommendations/engine/weights';
import { getCandidateDescription } from '../src/features/recommendations/candidateDescription';
import { createRecommendationHistoryEntry } from '../src/features/recommendations/recommendationHistory';
import type { PlaceCandidate, PlaceOpeningHoursPeriod } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const timeZone = 'Australia/Adelaide';
const threeAm = '2030-08-19T17:30:00.000Z';
const elevenAm = '2030-08-20T01:30:00.000Z';
const alwaysOpen: PlaceOpeningHoursPeriod[] = [{ open: { day: 0, hour: 0, minute: 0 } }];

const place = (id: string, primaryType: string, extra: Partial<PlaceCandidate> = {}): PlaceCandidate => ({
  id,
  providerId: id,
  provider: 'google_places',
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: id,
  primaryType,
  category: primaryType,
  types: [primaryType],
  tags: [primaryType],
  latitude: -34.9285,
  longitude: 138.6007,
  distanceKm: 1,
  isOpen: true,
  regularOpeningPeriods: alwaysOpen,
  rating: 4.4,
  userRatingCount: 250,
  ...extra,
});

const recommendationContext = (
  requestedDateTime: string,
  query = '',
): RecommendationContext => ({
  discoveryIntent: createDiscoveryIntent(query, {
    ...DEFAULT_DISCOVERY_FILTERS,
    timeMode: 'NOW',
    requestedDateTime,
  }),
  interests: [],
  maximumDistanceKm: 20,
  availableMinutes: 120,
  requestedDateTime,
  timeZone,
  timeMode: 'NOW',
  requireOpenNow: true,
  partySize: 'two',
  rejectedPlaceIds: [],
  recentRecommendations: [],
});

test('Google Maps type label closes the 3 AM beach classification gap without name matching', () => {
  const normalized = normalizeGoogleTextSearchResponse({ places: [{
    id: 'glenelg-fixture',
    displayName: { text: 'Coastal fixture' },
    location: { latitude: -34.98, longitude: 138.51 },
    primaryType: 'tourist_attraction',
    primaryTypeDisplayName: { text: 'Tourist attraction' },
    googleMapsTypeLabel: { text: 'Beach' },
    types: ['tourist_attraction'],
    currentOpeningHours: { openNow: true, periods: alwaysOpen },
    regularOpeningHours: { periods: alwaysOpen },
  }] }, { latitude: -34.92, longitude: 138.6 }).candidates[0]!;
  assert.equal(normalized.providerTypeLabel, 'Beach');

  const overnight = buildEligibleCandidatePool([normalized], {
    locationMode: 'CURRENT', timeZone, requestedDateTime: threeAm, timeMode: 'NOW',
    maximumDistanceKm: 20, query: '', rejectedPlaceIds: [], recentRecommendations: [], now: new Date(threeAm),
  });
  assert.equal(overnight.eligibleCandidates.length, 0);
  assert.deepEqual(overnight.rejectedCandidates[0]?.decision.reasons, ['TEMPORALLY_UNSUITABLE']);

  const explicit = buildEligibleCandidatePool([normalized], {
    locationMode: 'CURRENT', timeZone, requestedDateTime: threeAm, timeMode: 'NOW',
    maximumDistanceKm: 20, query: 'beach', rejectedPlaceIds: [], recentRecommendations: [], now: new Date(threeAm),
  });
  assert.equal(explicit.eligibleCandidates.length, 0);
  assert.deepEqual(explicit.rejectedCandidates[0]?.decision.reasons, ['TEMPORALLY_UNSUITABLE']);

  const daytime = buildEligibleCandidatePool([normalized], {
    locationMode: 'CURRENT', timeZone, requestedDateTime: elevenAm, timeMode: 'NOW',
    maximumDistanceKm: 20, query: '', rejectedPlaceIds: [], recentRecommendations: [], now: new Date(elevenAm),
  });
  assert.equal(daytime.eligibleCandidates.length, 1);
});

test('3 AM Empty Surprise keeps viable experiences and hard-excludes outdoors and utilities', () => {
  const closesAt = (hour: number, minute = 0): PlaceOpeningHoursPeriod[] => [{
    open: { day: 1, hour: 18, minute: 0 },
    close: { day: 2, hour, minute },
  }];
  const candidates = [
    place('bakery', 'bakery'),
    place('karaoke', 'karaoke_bar', { regularOpeningPeriods: closesAt(4) }),
    place('restaurant', 'restaurant', { regularOpeningPeriods: closesAt(4) }),
    place('bar', 'bar', { regularOpeningPeriods: closesAt(3, 30) }),
    place('arcade', 'amusement_center', { regularOpeningPeriods: closesAt(4) }),
    place('beach', 'tourist_attraction', { providerTypeLabel: 'Beach' }),
    place('trail', 'hiking_area'),
    place('supermarket', 'supermarket'),
    place('airport', 'airport'),
  ];
  const pool = buildEligibleCandidatePool(candidates, {
    locationMode: 'CURRENT', timeZone, requestedDateTime: threeAm, timeMode: 'NOW', availabilityMinutes: 120,
    maximumDistanceKm: 20, query: '', rejectedPlaceIds: [], recentRecommendations: [], now: new Date(threeAm),
  });
  assert.deepEqual(pool.eligibleCandidates.map(({ providerId }) => providerId), [
    'bakery', 'karaoke', 'restaurant', 'bar', 'arcade',
  ]);
  const reasons = Object.fromEntries(pool.rejectedCandidates.map(({ candidate, decision }) =>
    [candidate.providerId, decision.reasons]));
  assert.deepEqual(reasons.beach, ['TEMPORALLY_UNSUITABLE']);
  assert.deepEqual(reasons.trail, ['TEMPORALLY_UNSUITABLE']);
  assert.ok(reasons.supermarket?.includes('NON_EXPERIENTIAL'));
  assert.ok(reasons.airport?.includes('NON_EXPERIENTIAL'));
});

test('shared pool keeps a 24-hour bakery eligible and gives it meaningful bounded probability', () => {
  const bakery = place('all-hours-bakery', 'bakery');
  const candidates = [
    bakery,
    place('karaoke', 'karaoke_bar'),
    place('restaurant', 'restaurant'),
    place('arcade', 'amusement_center'),
    place('cinema', 'movie_theater'),
  ];
  const context = recommendationContext(threeAm);
  const eligible = buildEligibleCandidatePool(candidates, {
    locationMode: 'CURRENT', timeZone, requestedDateTime: threeAm, timeMode: 'NOW', availabilityMinutes: 120,
    maximumDistanceKm: 20, query: '', rejectedPlaceIds: [], recentRecommendations: [], now: new Date(threeAm),
  });
  assert.ok(eligible.eligibleCandidates.some(({ providerId }) => providerId === bakery.providerId));
  const distribution = getEmptySurpriseSamplingDistribution(
    eligible.eligibleCandidates.map((candidate) => scoreCandidate(candidate, context, () => 0.5)),
  );
  const bakeryProbability = distribution.find(({ candidate }) => candidate.place.providerId === bakery.providerId)?.probability ?? 0;
  assert.ok(bakeryProbability >= RESULT_CONTROL_DEFAULTS.MIN_MEANINGFUL_CANDIDATE_PROBABILITY);
  assert.ok(Math.max(...distribution.map(({ probability }) => probability)) <= RESULT_CONTROL_DEFAULTS.MAX_CANDIDATE_PROBABILITY + 0.000001);
});

test('initial plus eight replacements stay unique and materially diverse when supply exists', () => {
  const types = [
    'restaurant', 'bakery', 'cafe', 'bar', 'movie_theater', 'museum', 'art_gallery',
    'amusement_center', 'escape_room', 'tourist_attraction', 'karaoke_bar', 'performing_arts_theater',
  ];
  const candidates = Array.from({ length: 25 }, (_, index) => place(`candidate-${index}`, types[index % types.length]!));
  const base = recommendationContext(elevenAm);
  const shown: string[] = [];
  const families = new Set<string>();
  const history = [];
  for (let index = 0; index < 9; index += 1) {
    const context = { ...base, rejectedPlaceIds: [...shown], recentRecommendations: [...history] };
    const result = makeRecommendation(candidates, context, () => (index * 0.137 + 0.31) % 1);
    assert.ok(result);
    shown.push(result!.place.providerId);
    families.add(result!.recommendationFamily);
    history.push(createRecommendationHistoryEntry(result!.place));
  }
  assert.equal(new Set(shown).size, 9);
  assert.ok(families.size >= 5, `expected material diversity, received ${[...families].join(', ')}`);
});

test('Google photo metadata is strict, retains attribution, and rejects proxy inputs', () => {
  const photo = selectGooglePlacePhoto([{
    name: 'places/ChIJ_fixture/photos/AW-token_1', widthPx: 1600, heightPx: 900,
    authorAttributions: [{ displayName: 'Example Author', uri: 'https://www.google.com/maps/contrib/123' }],
  }]);
  assert.equal(photo?.resourceName, 'places/ChIJ_fixture/photos/AW-token_1');
  assert.equal(photo?.authorAttributions[0]?.displayName, 'Example Author');
  assert.equal(isGooglePlacePhotoResourceName('https://example.com/image.jpg'), false);
  assert.equal(isGooglePlacePhotoResourceName('places/x/photos/../../secret'), false);
});

test('Ticketmaster selects a non-fallback 16:9 event image without an extra request', () => {
  assert.equal(selectTicketmasterImage([
    { url: 'https://example.com/large-square.jpg', width: 2000, height: 2000, fallback: false },
    { url: 'https://example.com/fallback.jpg', width: 1920, height: 1080, fallback: true },
    { url: 'https://example.com/event.jpg', width: 1024, height: 576, fallback: false },
  ]), 'https://example.com/event.jpg');
});

test('result blurbs use provider copy first and factual deterministic fallbacks', () => {
  const provider = place('provider-copy', 'museum', { description: '<p>Provider Copy presents a focused exhibition of ceramic work.</p> Terms and conditions apply.' });
  assert.match(getCandidateDescription(provider), /^A focused exhibition of ceramic work\. Spend some time exploring this museum/);
  assert.match(getCandidateDescription(place('bakery', 'bakery'), {
    requestedDateTime: threeAm,
    timeZone,
    timeMode: 'NOW',
  }), /Open around the clock/);
  assert.match(getCandidateDescription(place('restaurant', 'japanese_restaurant')), /Japanese food/);
  assert.match(getCandidateDescription(place('activity', 'escape_room')), /escape room/);
  for (const copy of [getCandidateDescription(provider), getCandidateDescription(place('bakery', 'bakery'), {
    requestedDateTime: threeAm,
    timeZone,
    timeMode: 'NOW',
  })]) {
    assert.doesNotMatch(copy, /best|iconic|hidden gem|locals love|award-winning|must-see/i);
    assert.ok(copy.length <= 320);
  }
});

test('result UI uses provider hero media and stable native pins with coral selected-card branding', async () => {
  const [doScreen, aroundScreen, hero, resolver] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/components/cards/CandidateHeroImage.tsx'), 'utf8'),
    readFile(resolve(directory, '../supabase/functions/resolve-place-photo/index.ts'), 'utf8'),
  ]);
  assert.doesNotMatch(doScreen, /ExperienceArtwork/);
  assert.match(doScreen, /CandidateSourceSummary[\s\S]*candidate=\{place\}[\s\S]*showHeroImage/);
  assert.match(aroundScreen, /pinColor=\{mapState\.selectedCandidateId === identity \? colors\.coral : colors\.blue\}/);
  assert.match(aroundScreen, /borderColor: colors\.coral/);
  assert.doesNotMatch(aroundScreen.match(/<Marker[\s\S]*?\/>/)?.[0] ?? '', /image=|tracksViewChanges/);
  assert.match(hero, /resolveGooglePlacePhoto/);
  assert.match(hero, /authorAttributions/);
  assert.match(resolver, /authClient\.auth\.getUser\(\)/);
  assert.match(resolver, /isGooglePlacePhotoResourceName/);
  assert.doesNotMatch(hero, /GOOGLE_PLACES_API_KEY/);
});
