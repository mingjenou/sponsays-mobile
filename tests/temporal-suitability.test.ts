import assert from 'node:assert/strict';
import test from 'node:test';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import { DEFAULT_DISCOVERY_FILTERS } from '../src/features/discovery/options';
import { applyHardFilters } from '../src/features/recommendations/engine/filters';
import { makeRecommendation, type RecommendationContext } from '../src/features/recommendations/engine';
import { classifyExperienceType } from '../src/features/recommendations/experienceQuality';
import {
  getTemporalSuitability,
  getTemporalTimeBand,
  TEMPORAL_TIME_BANDS,
} from '../src/features/recommendations/temporalSuitability';
import type { PlaceCandidate, PlaceOpeningHoursPeriod } from '../src/types/place';

const timeZone = 'Australia/Adelaide';
const oneAm = '2030-08-19T15:30:00.000Z';
const elevenAm = '2030-08-20T01:30:00.000Z';
const alwaysOpen: PlaceOpeningHoursPeriod[] = [{ open: { day: 0, hour: 0, minute: 0 } }];
const openUntilThree: PlaceOpeningHoursPeriod[] = [{
  open: { day: 1, hour: 18, minute: 0 },
  close: { day: 2, hour: 3, minute: 0 },
}];
const openUntilTwo: PlaceOpeningHoursPeriod[] = [{
  open: { day: 1, hour: 18, minute: 0 },
  close: { day: 2, hour: 2, minute: 0 },
}];

const place = (
  id: string,
  primaryType: string,
  distanceKm: number,
  regularOpeningPeriods = alwaysOpen,
  types = [primaryType],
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
  tags: types,
  latitude: -34.9285,
  longitude: 138.6007,
  distanceKm,
  isOpen: true,
  rating: 4.5,
  userRatingCount: 300,
  regularOpeningPeriods,
});

const bakery = place('bakery', 'bakery', 1.2);
const karaoke = place('karaoke', 'karaoke_bar', 2, openUntilThree, ['bar', 'karaoke']);
const bar = place('bar', 'bar', 0.6, openUntilTwo);
const hike = place('hike', 'hiking_area', 0.8);
const beach = place('beach', 'beach', 1);
const supermarket = place('supermarket', 'supermarket', 0.2, alwaysOpen, ['supermarket', 'grocery_store']);
const airport = place('airport', 'airport', 5, alwaysOpen, ['airport', 'international_airport']);
const arcade = place('arcade', 'amusement_center', 3, openUntilThree, ['amusement_center', 'video_arcade']);
const overnightCandidates = [bakery, karaoke, bar, hike, beach, supermarket, airport, arcade];

const context = (requestedDateTime: string, query = ''): RecommendationContext => ({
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
  nowWindowMinutes: 180,
  requireOpenNow: true,
  partySize: 'two',
  rejectedPlaceIds: [],
  recentRecommendations: [],
});

const seededRandom = (seed: number): (() => number) => {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
};

test('central local-time bands classify overnight and daytime in the search timezone', () => {
  assert.deepEqual(TEMPORAL_TIME_BANDS.OVERNIGHT, { startMinutes: 0, endMinutes: 240 });
  assert.equal(getTemporalTimeBand(oneAm, timeZone), 'OVERNIGHT');
  assert.equal(getTemporalTimeBand(elevenAm, timeZone), 'DAY');
});

test('1 AM Empty Surprise keeps late experiences and excludes outdoors and utilities', () => {
  assert.deepEqual(
    applyHardFilters(overnightCandidates, context(oneAm)).map(({ id }) => id),
    [bakery.id, karaoke.id, bar.id, arcade.id],
  );
  assert.equal(classifyExperienceType(bakery), 'DESSERT_BAKERY');
  assert.equal(getTemporalSuitability(bakery, oneAm, timeZone).twentyFourHourReliability, 1);
  assert.equal(getTemporalSuitability(hike, oneAm, timeZone).emptySurpriseEligible, false);
  assert.equal(getTemporalSuitability(beach, oneAm, timeZone).emptySurpriseEligible, false);
});

test('daytime restores normal outdoor eligibility', () => {
  assert.deepEqual(
    applyHardFilters([hike, beach, bakery], context(elevenAm)).map(({ id }) => id),
    [hike.id, beach.id, bakery.id],
  );
});

test('explicit hike intent at 1 AM bypasses Empty Surprise temporal exclusion', () => {
  assert.deepEqual(applyHardFilters([hike, bakery], context(oneAm, 'hike')).map(({ id }) => id), [hike.id, bakery.id]);
  assert.equal(makeRecommendation([hike, bakery], context(oneAm, 'hike'), () => 0)?.place.id, hike.id);
});

test('verified 24-hour bakery has meaningful overnight Empty Surprise probability', () => {
  const eligible = [bakery, karaoke, bar, arcade];
  const selections = Array.from({ length: 300 }, (_, seed) =>
    makeRecommendation(eligible, context(oneAm), seededRandom(seed + 1))?.place.id);
  const bakerySelections = selections.filter((id) => id === bakery.id).length;
  assert.ok(bakerySelections >= 35, `expected meaningful bakery probability, received ${bakerySelections}/300`);
  assert.ok(new Set(selections).size >= 4);
});
