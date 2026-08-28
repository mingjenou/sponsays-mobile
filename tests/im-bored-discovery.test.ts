import assert from 'node:assert/strict';
import test from 'node:test';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import { DEFAULT_DISCOVERY_FILTERS } from '../src/features/discovery/options';
import { isAroundMeCandidateVisible } from '../src/features/discovery/aroundMeViewport';
import { isExplorationSuitable } from '../src/features/discovery/explorationSuitability';
import { getPlaceRemainingOpenMinutes } from '../src/features/discovery/placeAvailability';
import {
  classifyExperienceType,
  getExperienceActionabilityScore,
  getLocalDistinctivenessScore,
} from '../src/features/recommendations/experienceQuality';
import {
  getEmptySurpriseDiagnostics,
  makeRecommendation,
  type RecommendationContext,
} from '../src/features/recommendations/engine';
import { applyHardFilters } from '../src/features/recommendations/engine/filters';
import { scoreCandidate } from '../src/features/recommendations/engine/scoring';
import { createRecommendationHistoryEntry } from '../src/features/recommendations/recommendationHistory';
import type { PlaceCandidate, PlaceOpeningHoursPeriod } from '../src/types/place';

const timeZone = 'Australia/Adelaide';
const requestedDateTime = '2030-08-19T14:40:00.000Z'; // Tuesday 12:10 AM in Adelaide.
const openUntilTwo: PlaceOpeningHoursPeriod[] = [{
  open: { day: 1, hour: 18, minute: 0 },
  close: { day: 2, hour: 2, minute: 0 },
}];
const closesAtTwentyPast: PlaceOpeningHoursPeriod[] = [{
  open: { day: 1, hour: 18, minute: 0 },
  close: { day: 2, hour: 0, minute: 20 },
}];
const alwaysOpen: PlaceOpeningHoursPeriod[] = [{ open: { day: 0, hour: 0, minute: 0 } }];

const place = (
  id: string,
  distanceKm: number,
  primaryType: string,
  types: string[],
  regularOpeningPeriods: PlaceOpeningHoursPeriod[],
): PlaceCandidate => ({
  id,
  providerId: id,
  provider: 'google_places',
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: id,
  category: primaryType,
  primaryType,
  types,
  latitude: -34.9285,
  longitude: 138.6007,
  distanceKm,
  isOpen: true,
  rating: 4.4,
  userRatingCount: 350,
  regularOpeningPeriods,
  tags: types.map((type) => type.replaceAll('_', ' ')),
});

const genericBar = place('A-generic-bar', 0.3, 'bar', ['bar'], openUntilTwo);
const darts = place('B-darts', 0.4, 'bar', ['bar', 'darts'], openUntilTwo);
const liveMusic = { ...place('C-live-music', 1.1, 'live_music_venue', ['live_music_venue'], openUntilTwo), liveMusic: true };
const supermarket = place('D-supermarket', 0.2, 'supermarket', ['supermarket', 'grocery_store'], alwaysOpen);
const airport = place('E-airport', 5, 'airport', ['airport', 'international_airport'], alwaysOpen);
const bakery = place('F-late-bakery', 1.3, 'bakery', ['bakery'], alwaysOpen);
const nearlyClosed = place('G-closing-activity', 0.5, 'amusement_center', ['amusement_center'], closesAtTwentyPast);
const candidates = [genericBar, darts, liveMusic, supermarket, airport, bakery, nearlyClosed];

const context = (query = '', rejectedPlaceIds: string[] = [], recentRecommendations: RecommendationContext['recentRecommendations'] = []): RecommendationContext => ({
  discoveryIntent: createDiscoveryIntent(query, {
    ...DEFAULT_DISCOVERY_FILTERS,
    timeMode: 'NOW',
    requestedDateTime,
  }),
  interests: [],
  maximumDistanceKm: 20,
  availableMinutes: 180,
  requestedDateTime,
  timeZone,
  timeMode: 'NOW',
  nowWindowMinutes: 180,
  requireOpenNow: true,
  partySize: 'two',
  rejectedPlaceIds,
  recentRecommendations,
});

const seededRandom = (seed: number): (() => number) => {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
};

test("I'm bored eligibility keeps actionable and 24-hour experiences but removes utilities and closing-soon places", () => {
  assert.equal(getPlaceRemainingOpenMinutes(genericBar, requestedDateTime, timeZone), 110);
  assert.equal(getPlaceRemainingOpenMinutes(nearlyClosed, requestedDateTime, timeZone), 10);
  assert.equal(getPlaceRemainingOpenMinutes(bakery, requestedDateTime, timeZone), Number.POSITIVE_INFINITY);
  assert.deepEqual(
    applyHardFilters(candidates, context()).map(({ id }) => id),
    [genericBar.id, darts.id, liveMusic.id, bakery.id],
  );
});

test('actionability and distinctiveness let worthwhile farther experiences outrank a generic nearby bar', () => {
  const genericScore = scoreCandidate(genericBar, context(), () => 0.5).score;
  for (const candidate of [darts, liveMusic, bakery]) {
    const scored = scoreCandidate(candidate, context(), () => 0.5);
    assert.ok(scored.score > genericScore, `${candidate.id} should outrank the generic bar`);
    assert.ok(getExperienceActionabilityScore(candidate) > getExperienceActionabilityScore(genericBar));
    assert.ok(getLocalDistinctivenessScore(candidate) > getLocalDistinctivenessScore(genericBar));
  }
});

test('controlled Empty Surprise sampling gives stronger experiences credible probability without becoming deterministic', () => {
  const selections = Array.from({ length: 300 }, (_, seed) =>
    makeRecommendation(candidates, context(), seededRandom(seed + 1))?.place.id);
  const counts = new Map(selections.map((id) => [id, selections.filter((value) => value === id).length]));
  const strongerSelections = [darts.id, liveMusic.id, bakery.id]
    .reduce((sum, id) => sum + (counts.get(id) ?? 0), 0);
  assert.ok(strongerSelections > (counts.get(genericBar.id) ?? 0) * 2);
  assert.ok((counts.get(genericBar.id) ?? 0) > 0, 'generic eligible venues retain controlled probability');
  assert.equal(counts.has(supermarket.id), false);
  assert.equal(counts.has(airport.id), false);
  assert.equal(counts.has(nearlyClosed.id), false);
});

test('24-hour diagnostics trace the bakery from the raw pool through eligibility and selection', () => {
  const selected = makeRecommendation([bakery], context(), () => 0.5);
  assert.ok(selected);
  const diagnostics = getEmptySurpriseDiagnostics(candidates, context(), selected);
  assert.ok(diagnostics);
  assert.equal(diagnostics.raw24HourCandidateCount, 3);
  assert.equal(diagnostics.eligible24HourCandidateCount, 1);
  assert.equal(diagnostics.selected24HourCandidateCount, 1);
});

test('recent rejection history penalizes the same experience type within an otherwise shared family', () => {
  const secondDarts = place('second-darts', 0.45, 'bar', ['bar', 'darts'], openUntilTwo);
  const karaoke = place('karaoke', 0.5, 'bar', ['bar', 'karaoke'], openUntilTwo);
  const history = [createRecommendationHistoryEntry(darts)];
  const replacement = makeRecommendation(
    [darts, secondDarts, karaoke, liveMusic],
    context('', [darts.id], history),
    () => 0.5,
  );
  assert.ok(replacement);
  assert.notEqual(classifyExperienceType(replacement.place), 'DARTS');
});

test('Around Me shares empty-discovery suitability and verified remaining-window rules', () => {
  const now = new Date(requestedDateTime);
  assert.equal(isAroundMeCandidateVisible(bakery, now, timeZone), true);
  assert.equal(isAroundMeCandidateVisible(supermarket, now, timeZone), false);
  assert.equal(isAroundMeCandidateVisible(airport, now, timeZone), false);
  assert.equal(isAroundMeCandidateVisible(nearlyClosed, now, timeZone), false);
});

test('explicit utility intent passes suitability while generic Surprise remains strict', () => {
  assert.equal(isExplorationSuitable(supermarket, ''), false);
  assert.equal(isExplorationSuitable(supermarket, 'supermarket'), true);
  assert.deepEqual(applyHardFilters([supermarket], context('supermarket')), [supermarket]);
  assert.equal(isExplorationSuitable(airport, ''), false);
  assert.equal(isExplorationSuitable(airport, 'Melbourne Airport'), true);
  assert.deepEqual(applyHardFilters([airport], context('Melbourne Airport')), [airport]);
});
