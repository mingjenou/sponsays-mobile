import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { DiscoveryContext } from '../src/features/discovery/context';
import type { EventIntelligenceProvider } from '../src/features/discovery/eventIntelligence';
import type { MapIntelligenceProvider } from '../src/features/discovery/mapIntelligence';
import { BROAD_NEARBY_GROUPS, CURRENT_LOCATION_DISCOVERY_PROFILE } from '../src/features/discovery/nearbyPlaces';
import {
  applyFinalEmptySurpriseOutdoorInvariant,
  createSurpriseCandidateSession,
  expandSurpriseCandidateDiscovery,
  getNextSurpriseLaneCandidates,
  markSurpriseCandidateShown,
  prepareSurpriseSessionCoverage,
  shouldExpandSurpriseDiscovery,
  type SurpriseDiscoveryResult,
} from '../src/features/discovery/surpriseDiscovery';
import { DEFAULT_DISCOVERY_FILTERS } from '../src/features/discovery/options';
import {
  classifySponSaysDecisionLane,
  getAvailableDecisionLanes,
} from '../src/features/recommendations/decisionPolicy';
import { classifyOutdoorNatureEvidence } from '../src/features/recommendations/outdoorNature';
import {
  clearRecentContextDiversityHistory,
  excludeRecentSurpriseVenues,
  getRecentSurpriseVenueIdentities,
  RECENT_CONTEXT_DIVERSITY_TTL_MS,
  RECENT_SURPRISE_VENUE_LIMIT,
  rememberRecentSurpriseVenueIdentity,
} from '../src/features/recommendations/recentContextDiversity';
import { getTemporalSuitability } from '../src/features/recommendations/temporalSuitability';
import type { DiscoveryCandidate, PlaceCandidate } from '../src/types/place';

const center = { latitude: -34.9285, longitude: 138.6007, source: 'device' as const };
const requestedDateTime = '2030-01-15T16:30:00.000Z'; // 03:00 Australia/Adelaide

const context = (dateTime = requestedDateTime): DiscoveryContext => ({
  locationMode: 'CURRENT',
  searchCenter: center,
  locationLabel: 'Current location',
  timeZone: 'Australia/Adelaide',
  temporalMode: 'FUTURE',
  requestedDateTime: dateTime,
  query: '',
  searchMode: 'EMPTY_SURPRISE',
  filters: {
    ...DEFAULT_DISCOVERY_FILTERS,
    timeMode: 'FUTURE',
    requestedDateTime: dateTime,
  },
});

const place = (id: string, primaryType: string, extra: Partial<PlaceCandidate> = {}): PlaceCandidate => ({
  id,
  providerId: id,
  provider: 'google_places',
  source: 'google_places_text_search',
  kind: 'PLACE',
  name: id,
  primaryType,
  primaryTypeDisplayName: primaryType.replaceAll('_', ' '),
  providerTypeLabel: primaryType.replaceAll('_', ' '),
  types: [primaryType],
  tags: [primaryType],
  latitude: center.latitude,
  longitude: center.longitude,
  distanceKm: 1,
  isOpen: true,
  rating: 4.5,
  userRatingCount: 200,
  ...extra,
});

const result = (candidates: DiscoveryCandidate[]): SurpriseDiscoveryResult => ({
  candidates,
  provenance: new Map(candidates.map((candidate) => [
    `${candidate.provider}:${candidate.providerId}`,
    ['semantic_search'] as const,
  ])),
  diagnostics: {
    semanticRawCount: candidates.length,
    nearbyRawCount: 0,
    eventRawCount: 0,
    mergedRawCount: candidates.length,
    uniqueAfterDedupeCount: candidates.length,
    sourceDistribution: {
      semantic_search: candidates.length,
      nearby_support: 0,
      ticketmaster: 0,
      diversity_expansion: 0,
    },
    diversityExpansionTriggered: false,
    diversityExpansionCandidateCount: 0,
  },
  providerHealth: 'HEALTHY',
  semanticGrounding: 'disabled',
});

test('nine-result Surprise session covers every available material decision lane before repetition', () => {
  const candidates = [
    place('bowling', 'bowling_alley'),
    place('meal', 'restaurant'),
    place('garden', 'botanical_garden'),
    place('museum', 'museum'),
    place('cinema', 'movie_theater'),
    place('concert', 'live_music_venue'),
    place('aquarium', 'aquarium'),
    place('bar', 'bar'),
    place('bakery', 'bakery'),
  ];
  let session = createSurpriseCandidateSession('coverage', result(candidates), new Date(0), 'coverage', () => 0.42);
  session = prepareSurpriseSessionCoverage(session, candidates, () => 0.42);
  let remaining = [...candidates];
  const shownLanes: string[] = [];
  for (let index = 0; index < 9; index += 1) {
    const selected = getNextSurpriseLaneCandidates(session, remaining)[0];
    assert.ok(selected);
    shownLanes.push(classifySponSaysDecisionLane(selected));
    session = markSurpriseCandidateShown(session, selected);
    remaining = remaining.filter(({ providerId }) => providerId !== selected.providerId);
  }
  assert.equal(new Set(shownLanes).size, 9);
  assert.deepEqual(new Set(shownLanes), new Set(getAvailableDecisionLanes(candidates)));
});

test('food and city discovery cannot repeat during early healthy lane coverage', () => {
  const candidates = [
    ...Array.from({ length: 4 }, (_, index) => place(`food-${index}`, 'restaurant')),
    ...Array.from({ length: 3 }, (_, index) => place(`museum-${index}`, 'museum')),
    place('activity', 'go_karting_venue'), place('nature', 'park'),
    place('entertainment', 'movie_theater'), place('live', 'live_music_venue'),
    place('nightlife', 'bar'), place('dessert', 'bakery'),
  ];
  let session = createSurpriseCandidateSession('early', result(candidates), new Date(0), 'early', () => 0.7);
  session = prepareSurpriseSessionCoverage(session, candidates, () => 0.7);
  let remaining = [...candidates];
  const firstSix: string[] = [];
  for (let index = 0; index < 6; index += 1) {
    const selected = getNextSurpriseLaneCandidates(session, remaining)[0];
    assert.ok(selected);
    firstSix.push(classifySponSaysDecisionLane(selected));
    session = markSurpriseCandidateShown(session, selected);
    remaining = remaining.filter(({ providerId }) => providerId !== selected.providerId);
  }
  assert.ok(firstSix.filter((lane) => lane === 'FOOD').length <= 1);
  assert.ok(firstSix.filter((lane) => lane === 'CITY_DISCOVERY').length <= 1);
});

test('immediate same-context Surprise session hard-excludes exact venues with bounded TTL memory', () => {
  clearRecentContextDiversityHistory();
  const key = 'same-context';
  const now = new Date('2030-01-15T12:00:00.000Z');
  const candidates = Array.from({ length: 18 }, (_, index) => place(`venue-${index}`, 'restaurant'));
  candidates.slice(0, 9).forEach((candidate) =>
    rememberRecentSurpriseVenueIdentity(key, `${candidate.provider}:${candidate.providerId}`, now));
  const recent = getRecentSurpriseVenueIdentities(key, now);
  const secondSession = excludeRecentSurpriseVenues(candidates, recent).slice(0, 9);
  assert.equal(secondSession.length, 9);
  assert.equal(secondSession.some((candidate) => candidates.slice(0, 9).includes(candidate)), false);
  assert.equal(recent.length, 9);

  Array.from({ length: 30 }, (_, index) => `google_places:bounded-${index}`).forEach((identity) =>
    rememberRecentSurpriseVenueIdentity(key, identity, now));
  assert.equal(getRecentSurpriseVenueIdentities(key, now).length, RECENT_SURPRISE_VENUE_LIMIT);
  assert.equal(getRecentSurpriseVenueIdentities(
    key,
    new Date(now.getTime() + RECENT_CONTEXT_DIVERSITY_TTL_MS),
  ).length, 0);
});

test('constrained initial breadth triggers exactly one bounded semantic expansion', async () => {
  const initial = result([place('one', 'restaurant'), place('two', 'museum')]);
  let mapCalls = 0;
  const maps: MapIntelligenceProvider = {
    provider: 'google_maps',
    semantic: {
      status: 'disabled',
      async discover() { return { candidates: [], health: 'UNAVAILABLE', semanticGrounding: 'disabled' }; },
    },
    async discoverStructured(discoveryContext, options) {
      mapCalls += 1;
      assert.equal(options.strategy, 'text_search');
      assert.match(discoveryContext.query, /local experiences|late night/i);
      return {
        candidates: [place('expanded-activity', 'video_arcade'), place('expanded-live', 'live_music_venue')],
        health: 'HEALTHY',
        semanticGrounding: 'disabled',
      };
    },
  };
  const events: EventIntelligenceProvider = {
    provider: 'ticketmaster',
    async discover() { return { candidates: [], health: 'HEALTHY' }; },
  };
  assert.equal(shouldExpandSurpriseDiscovery(initial.candidates), true);
  const expanded = await expandSurpriseCandidateDiscovery(
    context('2030-01-16T06:00:00.000Z'),
    { radiusMeters: 20_000, availabilityMinutes: 360, nowWindowMinutes: 180 },
    { maps, events },
    initial,
  );
  assert.equal(mapCalls, 1);
  assert.equal(expanded.diagnostics.diversityExpansionTriggered, true);
  assert.equal(expanded.diagnostics.diversityExpansionCandidateCount, 2);
  assert.equal(expanded.candidates.length, 4);
});

test('03:00 outdoor classifier closes provider-label and conservative name gaps without misclassifying restaurants', () => {
  const providerLabelBeach = place('label-beach', 'tourist_attraction', {
    name: 'Coastal reserve', providerTypeLabel: 'Beach', types: ['tourist_attraction'],
  });
  const genericNameBeach = place('name-beach', 'tourist_attraction', {
    name: 'Glenelg Beach', providerTypeLabel: 'Tourist attraction',
    types: ['tourist_attraction', 'point_of_interest', 'establishment'],
  });
  const restaurant = place('beach-house', 'restaurant', {
    name: 'Beach House Restaurant', providerTypeLabel: 'Restaurant', types: ['restaurant', 'food'],
  });
  assert.equal(classifyOutdoorNatureEvidence(providerLabelBeach).evidence, 'PROVIDER_LABEL');
  assert.equal(classifyOutdoorNatureEvidence(genericNameBeach).evidence, 'NAME_SAFETY_FALLBACK');
  assert.equal(classifyOutdoorNatureEvidence(restaurant).isOutdoorNature, false);
  assert.equal(getTemporalSuitability(providerLabelBeach, requestedDateTime, 'Australia/Adelaide').emptySurpriseEligible, false);
  assert.equal(getTemporalSuitability(genericNameBeach, requestedDateTime, 'Australia/Adelaide').emptySurpriseEligible, false);
  assert.equal(getTemporalSuitability(restaurant, requestedDateTime, 'Australia/Adelaide').emptySurpriseEligible, true);
  const invariant = applyFinalEmptySurpriseOutdoorInvariant(
    [providerLabelBeach, genericNameBeach, restaurant],
    context(),
  );
  assert.deepEqual(invariant.candidates.map(({ id }) => id), ['beach-house']);
  assert.equal(invariant.rejectedCount, 2);
});

test('15:30 Empty Surprise does not globally suppress nature', () => {
  const garden = place('day-garden', 'botanical_garden');
  const daytime = context('2030-01-16T05:00:00.000Z');
  assert.equal(getTemporalSuitability(garden, daytime.requestedDateTime, daytime.timeZone).emptySurpriseEligible, true);
  assert.deepEqual(applyFinalEmptySurpriseOutdoorInvariant([garden], daytime).candidates, [garden]);
});

test('Empty Surprise uses the shared broad current-location profile', () => {
  assert.equal(CURRENT_LOCATION_DISCOVERY_PROFILE, 'broad');
  assert.equal(BROAD_NEARBY_GROUPS.length, 3);
  const types = new Set<string>(BROAD_NEARBY_GROUPS.flat());
  [
    'restaurant', 'cafe', 'bakery', 'bar', 'movie_theater',
    'performing_arts_theater', 'amusement_center', 'museum', 'art_gallery',
    'tourist_attraction', 'park', 'hiking_area', 'national_park', 'botanical_garden',
  ].forEach((type) => assert.equal(types.has(type), true, `${type} should be requested`));
});

test('Google photo attribution is one muted line and Around Me removes only its custom Google pill', () => {
  const hero = readFileSync('src/components/cards/CandidateHeroImage.tsx', 'utf8');
  const aroundMe = readFileSync('app/(tabs)/around-me.tsx', 'utf8');
  assert.match(hero, /Google Maps\$\{attributions\.length \? ' · Photo by ' : ''\}/);
  assert.match(hero, /attributionLink: \{[^}]*color: colors\.charcoalMuted/);
  assert.doesNotMatch(aroundMe, /Places · Google Maps/);
  assert.match(aroundMe, /Events · Ticketmaster/);
  assert.match(aroundMe, /<Marker/);
});
