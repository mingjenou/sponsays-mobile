import assert from 'node:assert/strict';
import test from 'node:test';
import type { DiscoveryContext } from '../src/features/discovery/context';
import type { MapIntelligenceProvider } from '../src/features/discovery/mapIntelligence';
import {
  BROAD_NEARBY_GROUPS,
  buildBroadNearbySearches,
  CURRENT_LOCATION_DISCOVERY_PROFILE,
  MAX_NEARBY_PROVIDER_CALLS,
} from '../src/features/discovery/nearbyPlaces';
import {
  balanceSurpriseCandidateUniverse,
  buildSurpriseProviderIntent,
  createSurpriseCandidateSession,
  discoverSurpriseCandidates,
  limitSurpriseRawUniverse,
  markSurpriseCandidateShown,
  mergeSurpriseCandidateSources,
  SURPRISE_ELIGIBLE_UNIVERSE_LIMIT,
  SURPRISE_RAW_UNIVERSE_LIMIT,
} from '../src/features/discovery/surpriseDiscovery';
import { DEFAULT_DISCOVERY_FILTERS } from '../src/features/discovery/options';
import type { EventIntelligenceProvider } from '../src/features/discovery/eventIntelligence';
import { buildEligibleCandidatePool, createEligibilityContextFromDiscovery } from '../src/features/recommendations/eligibility';
import { countExperienceFamilies } from '../src/features/recommendations/experienceFamily';
import type { DiscoveryCandidate, EventCandidate, PlaceCandidate } from '../src/types/place';

const center = { latitude: -34.9285, longitude: 138.6007, source: 'device' as const };
const alwaysOpen = [{ open: { day: 0, hour: 0, minute: 0 } }];

const discoveryContext = (
  requestedDateTime = '2030-01-16T00:30:00.000Z',
  query = '',
): DiscoveryContext => ({
  locationMode: 'CURRENT',
  searchCenter: center,
  locationLabel: 'Current location',
  timeZone: 'Australia/Adelaide',
  temporalMode: 'FUTURE',
  requestedDateTime,
  query,
  searchMode: query ? 'TYPED_INTENT' : 'EMPTY_SURPRISE',
  filters: {
    ...DEFAULT_DISCOVERY_FILTERS,
    timeMode: 'FUTURE',
    requestedDateTime,
    availability: 'flexible',
  },
});

const place = (
  id: string,
  primaryType: string,
  extra: Partial<PlaceCandidate> = {},
): PlaceCandidate => ({
  id,
  providerId: id,
  provider: 'google_places',
  source: 'google_places_text_search',
  kind: 'PLACE',
  name: id,
  primaryType,
  types: [primaryType],
  category: primaryType,
  tags: [primaryType],
  latitude: center.latitude,
  longitude: center.longitude,
  distanceKm: 1,
  isOpen: true,
  regularOpeningPeriods: alwaysOpen,
  rating: 4.6,
  userRatingCount: 200,
  ...extra,
});

const event = (id: string): EventCandidate => ({
  id,
  providerId: id,
  provider: 'ticketmaster',
  source: 'ticketmaster_discovery_api',
  sourceType: 'ticketing',
  kind: 'EVENT',
  name: id,
  category: 'Event',
  tags: ['event'],
  latitude: center.latitude,
  longitude: center.longitude,
  startsAt: '2030-01-16T01:00:00.000Z',
  endsAt: '2030-01-16T03:00:00.000Z',
  timeZone: 'Australia/Adelaide',
  attendanceMode: 'FIXED_START',
  eventStatus: 'onsale',
  opportunityScarcity: 0.8,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
});

const providerFixture = (
  semanticCandidates: DiscoveryCandidate[],
  nearbyCandidates: DiscoveryCandidate[],
  eventCandidates: EventCandidate[],
) => {
  const mapCalls: { query: string; strategy: string; context: DiscoveryContext; profile?: string }[] = [];
  const eventCalls: DiscoveryContext[] = [];
  const maps: MapIntelligenceProvider = {
    provider: 'google_maps',
    semantic: {
      status: 'disabled',
      async discover() {
        return { candidates: [], health: 'UNAVAILABLE', semanticGrounding: 'disabled' };
      },
    },
    async discoverStructured(context, options) {
      mapCalls.push({
        query: context.query,
        strategy: options.strategy,
        context,
        ...(options.nearbyProfile ? { profile: options.nearbyProfile } : {}),
      });
      return {
        candidates: options.strategy === 'text_search' ? semanticCandidates : nearbyCandidates,
        health: 'HEALTHY',
        semanticGrounding: 'disabled',
      };
    },
  };
  const events: EventIntelligenceProvider = {
    provider: 'ticketmaster',
    async discover(context) {
      eventCalls.push(context);
      return { candidates: eventCandidates, health: 'HEALTHY' };
    },
  };
  return {
    providers: { maps, events },
    mapCalls,
    getEventCalls: () => eventCalls.length,
    getEventContexts: () => eventCalls,
  };
};

const options = { radiusMeters: 20_000, availabilityMinutes: 360, nowWindowMinutes: 180 };

test('Empty Surprise combines semantic search, broad Around Me supply, and events', async () => {
  const fixture = providerFixture(
    [place('museum', 'museum')],
    [place('cafe', 'cafe', { source: 'google_places_nearby_search' })],
    [event('concert')],
  );
  const result = await discoverSurpriseCandidates(discoveryContext(), options, fixture.providers);
  assert.deepEqual(fixture.mapCalls.map(({ strategy }) => strategy), ['text_search', 'broad_nearby']);
  assert.equal(fixture.mapCalls[1]?.profile, CURRENT_LOCATION_DISCOVERY_PROFILE);
  assert.notEqual(fixture.mapCalls[0]?.query, '');
  assert.equal(fixture.getEventCalls(), 1);
  assert.equal(fixture.getEventContexts()[0]?.query, 'What events are happening at 11:00 am on Wednesday 16 January 2030 near my current location?');
  assert.equal(result.candidates.length, 3);
  assert.deepEqual(result.diagnostics, {
    semanticRawCount: 1,
    nearbyRawCount: 1,
    eventRawCount: 1,
    mergedRawCount: 3,
    uniqueAfterDedupeCount: 3,
    sourceDistribution: { semantic_search: 1, nearby_support: 1, ticketmaster: 1, diversity_expansion: 0 },
    diversityExpansionTriggered: false,
    diversityExpansionCandidateCount: 0,
  });
});

test('open-ended question retains user context while broad providers receive provider-only intent', async () => {
  const fixture = providerFixture([], [place('open-cafe', 'cafe')], [event('open-event')]);
  const context = discoveryContext('2030-01-16T00:30:00.000Z', 'What is there to do?');
  const result = await discoverSurpriseCandidates(context, options, fixture.providers);
  assert.equal(context.query, 'What is there to do?');
  assert.equal(context.searchMode, 'TYPED_INTENT');
  assert.deepEqual(fixture.mapCalls.map(({ strategy }) => strategy), ['text_search', 'broad_nearby']);
  assert.notEqual(fixture.mapCalls[0]?.query, context.query);
  assert.equal(fixture.mapCalls[1]?.query, '');
  assert.equal(fixture.getEventCalls(), 1);
  assert.equal(fixture.getEventContexts()[0]?.query,
    'What events are happening at 11:00 am on Wednesday 16 January 2030 near my current location?');
  assert.equal(result.candidates.length, 2);
  const destination: DiscoveryContext = {
    ...context,
    locationMode: 'DESTINATION',
    searchCenter: { latitude: 51.5074, longitude: -0.1278, source: 'destination' },
    locationLabel: 'London, United Kingdom',
    placeId: 'selected-london',
    timeZone: 'Europe/London',
    requestedDateTime: '2030-06-15T18:30:00.000Z',
  };
  const destinationFixture = providerFixture([], [], []);
  const empty = await discoverSurpriseCandidates(destination, options, destinationFixture.providers);
  assert.equal(empty.candidates.length, 0);
  assert.equal(destinationFixture.mapCalls[1]?.context.searchCenter.latitude, 51.5074);
  assert.equal(destinationFixture.mapCalls[1]?.context.placeId, 'selected-london');
  assert.equal(destinationFixture.mapCalls[1]?.context.timeZone, 'Europe/London');
  assert.equal(destinationFixture.mapCalls[1]?.context.requestedDateTime, destination.requestedDateTime);
  assert.equal(destinationFixture.mapCalls[1]?.context.filters?.availability, destination.filters?.availability);
  assert.match(destinationFixture.getEventContexts()[0]?.query ?? '',
    /^What events are happening at 7:30 pm on Saturday 15 June 2030 in London, United Kingdom\?$/);
  await assert.rejects(
    discoverSurpriseCandidates(discoveryContext(context.requestedDateTime, 'vegetarian bakery'), options, fixture.providers),
    /empty or open-ended context/,
  );
});

test('blank and explicit open-ended searches build the same bounded place-and-event pool', async () => {
  const semantic = [place('museum', 'museum')];
  const nearby = [place('cafe', 'cafe', { source: 'google_places_nearby_search' })];
  const scheduled = [event('concert')];
  const blank = await discoverSurpriseCandidates(
    discoveryContext(), options, providerFixture(semantic, nearby, scheduled).providers,
  );
  const explicit = await discoverSurpriseCandidates(
    discoveryContext(undefined, 'What is there to do?'), options,
    providerFixture(semantic, nearby, scheduled).providers,
  );
  assert.deepEqual(explicit.candidates.map(({ providerId }) => providerId),
    blank.candidates.map(({ providerId }) => providerId));
  assert.deepEqual(explicit.diagnostics.sourceDistribution, blank.diagnostics.sourceDistribution);
});

test('typed discovery remains distinct from the internal Empty Surprise intent', () => {
  const blank = discoveryContext();
  const typed = discoveryContext(blank.requestedDateTime, 'Japanese food');
  assert.equal(blank.searchMode, 'EMPTY_SURPRISE');
  assert.equal(typed.searchMode, 'TYPED_INTENT');
  assert.match(buildSurpriseProviderIntent(blank), /fun things to do|experiences|late night|24 hour/i);
  assert.equal(typed.query, 'Japanese food');
});

test('Do and Around Me use the same broad current-location Nearby groups', () => {
  const surprise = buildBroadNearbySearches({
    latitude: center.latitude,
    longitude: center.longitude,
    maxCandidates: 30,
    profile: CURRENT_LOCATION_DISCOVERY_PROFILE,
  });
  const broad = buildBroadNearbySearches({ latitude: center.latitude, longitude: center.longitude, maxCandidates: 30 });
  assert.equal(surprise.length, MAX_NEARBY_PROVIDER_CALLS);
  assert.equal(broad.length, MAX_NEARBY_PROVIDER_CALLS);
  assert.deepEqual(surprise.map(({ includedTypes }) => includedTypes), BROAD_NEARBY_GROUPS.map((types) => [...types]));
  assert.deepEqual(broad.map(({ includedTypes }) => includedTypes), BROAD_NEARBY_GROUPS.map((types) => [...types]));
});

test('Do reserves every bounded Around Me source candidate before semantic extras', () => {
  const nearby = Array.from({ length: 30 }, (_unused, index) =>
    place(`nearby-${index}`, 'museum', { source: 'google_places_nearby_search' }));
  const events = Array.from({ length: 20 }, (_unused, index) => event(`event-${index}`));
  const semantic = Array.from({ length: 20 }, (_unused, index) => place(`semantic-${index}`, 'tourist_attraction'));
  const merged = mergeSurpriseCandidateSources([
    { provenance: 'semantic_search', candidates: semantic },
    { provenance: 'nearby_support', candidates: nearby },
    { provenance: 'ticketmaster', candidates: events },
  ]);
  const limited = limitSurpriseRawUniverse(merged.candidates, merged.provenance);
  const identities = new Set(limited.map((candidate) => `${candidate.provider}:${candidate.providerId}`));
  assert.equal(limited.length, SURPRISE_RAW_UNIVERSE_LIMIT);
  assert.ok(nearby.every((candidate) => identities.has(`${candidate.provider}:${candidate.providerId}`)));
  assert.ok(events.every((candidate) => identities.has(`${candidate.provider}:${candidate.providerId}`)));
});

test('blank Surprise family breadth is not narrower than generic fun semantic supply', async () => {
  const semantic = [
    place('typed-activity', 'amusement_center'),
    place('typed-culture', 'museum'),
    place('typed-food', 'restaurant'),
    place('typed-outdoors', 'park'),
  ];
  const nearby = [place('nearby-cinema', 'movie_theater'), place('nearby-bar', 'bar')];
  const fixture = providerFixture(semantic, nearby, [event('live-event')]);
  const result = await discoverSurpriseCandidates(discoveryContext(), options, fixture.providers);
  const context = discoveryContext();
  const eligibility = (candidates: readonly DiscoveryCandidate[]) => buildEligibleCandidatePool(
    candidates,
    createEligibilityContextFromDiscovery(context, {
      availabilityMinutes: 360,
      maximumDistanceKm: 20,
      rejectedPlaceIds: [],
      recentRecommendations: [],
      now: new Date('2030-01-15T12:00:00.000Z'),
    }),
  ).eligibleCandidates;
  const familyBreadth = (candidates: readonly DiscoveryCandidate[]) =>
    Object.values(countExperienceFamilies(candidates)).filter((count) => count > 0).length;
  assert.ok(familyBreadth(eligibility(result.candidates)) >= familyBreadth(eligibility(semantic)));
});

test('Google semantic and Nearby duplicates merge once and retain richest verified metadata', () => {
  const semantic = place('shared-google-id', 'museum', {
    description: 'A distinctive cultural stop.',
    tags: ['museum', 'culture'],
  });
  const nearby = place('shared-google-id', 'museum', {
    source: 'google_places_nearby_search',
    tags: ['museum'],
    placePhoto: { resourceName: 'places/shared/photos/1', authorAttributions: [] },
    regularOpeningPeriods: alwaysOpen,
    googleMapsUri: 'https://maps.google.com/?cid=1',
  });
  const merged = mergeSurpriseCandidateSources([
    { provenance: 'semantic_search', candidates: [semantic] },
    { provenance: 'nearby_support', candidates: [nearby] },
  ]);
  assert.equal(merged.candidates.length, 1);
  const candidate = merged.candidates[0] as PlaceCandidate;
  assert.equal(candidate.description, semantic.description);
  assert.equal(candidate.placePhoto?.resourceName, 'places/shared/photos/1');
  assert.equal(candidate.googleMapsUri, nearby.googleMapsUri);
  assert.deepEqual(merged.provenance.get('google_places:shared-google-id'), ['semantic_search', 'nearby_support']);
});

test('03:00 Surprise keeps verified late-night experiences and excludes outdoors and utilities', () => {
  const overnight = discoveryContext('2030-01-15T16:30:00.000Z');
  const candidates = [
    place('bakery', 'bakery'),
    place('restaurant', 'restaurant'),
    place('karaoke', 'karaoke_bar'),
    place('arcade', 'video_arcade'),
    place('bar', 'bar'),
    place('beach', 'beach'),
    place('park', 'park'),
    place('supermarket', 'supermarket'),
  ];
  const pool = buildEligibleCandidatePool(candidates, createEligibilityContextFromDiscovery(overnight, {
    availabilityMinutes: 360,
    maximumDistanceKm: 20,
    rejectedPlaceIds: [],
    recentRecommendations: [],
    now: new Date('2030-01-15T12:00:00.000Z'),
  }));
  assert.deepEqual(pool.eligibleCandidates.map(({ id }) => id).sort(), ['arcade', 'bakery', 'bar', 'karaoke', 'restaurant']);
  assert.ok(pool.rejectedCandidates.find(({ candidate }) => candidate.id === 'beach')?.decision.reasons.includes('TEMPORALLY_UNSUITABLE'));
  assert.ok(pool.rejectedCandidates.find(({ candidate }) => candidate.id === 'supermarket')?.decision.reasons.includes('NON_EXPERIENTIAL'));
});

test('11:00 Surprise allows mixed daytime experiences when hard eligibility passes', () => {
  const daytime = discoveryContext('2030-01-16T00:30:00.000Z');
  const candidates = [
    place('beach', 'beach'), place('park', 'park'), place('museum', 'museum'),
    place('bakery', 'bakery'), place('restaurant', 'restaurant'), place('activity', 'amusement_center'),
  ];
  const pool = buildEligibleCandidatePool(candidates, createEligibilityContextFromDiscovery(daytime, {
    availabilityMinutes: 360,
    maximumDistanceKm: 20,
    rejectedPlaceIds: [],
    recentRecommendations: [],
    now: new Date('2030-01-15T12:00:00.000Z'),
  }));
  assert.equal(pool.eligibleCandidates.length, candidates.length);
});

test('one immutable Surprise session supports an initial result and eight unique replacements with no provider rerun', async () => {
  const semantic = Array.from({ length: 12 }, (_, index) => place(`candidate-${index}`, index % 2 ? 'museum' : 'restaurant'));
  const fixture = providerFixture(semantic, [], []);
  const result = await discoverSurpriseCandidates(discoveryContext(), options, fixture.providers);
  let session = createSurpriseCandidateSession('same-context', result, new Date('2030-01-15T12:00:00.000Z'), 'session-1');
  const originalUniverse = session.candidates;
  session.candidates.slice(0, 9).forEach((candidate) => { session = markSurpriseCandidateShown(session, candidate); });
  assert.equal(session.shownProviderIds.size, 9);
  assert.strictEqual(session.candidates, originalUniverse);
  assert.equal(fixture.mapCalls.length, 2);
  assert.equal(fixture.getEventCalls(), 1);
});

test('balanced pool preserves alternatives and new sessions accept deterministic different random inputs', () => {
  const food = Array.from({ length: 30 }, (_, index) => place(`food-${index}`, 'restaurant'));
  const alternatives = [place('museum', 'museum'), place('cinema', 'movie_theater'), place('park', 'park'), place('bar', 'bar')];
  const balanced = balanceSurpriseCandidateUniverse([...food, ...alternatives], SURPRISE_ELIGIBLE_UNIVERSE_LIMIT);
  assert.equal(balanced.length, SURPRISE_ELIGIBLE_UNIVERSE_LIMIT);
  assert.ok(alternatives.every((candidate) => balanced.some(({ id }) => id === candidate.id)));
  const result = {
    candidates: balanced,
    provenance: new Map(),
    diagnostics: {
      semanticRawCount: balanced.length,
      nearbyRawCount: 0,
      eventRawCount: 0,
      mergedRawCount: balanced.length,
      uniqueAfterDedupeCount: balanced.length,
      sourceDistribution: { semantic_search: balanced.length, nearby_support: 0, ticketmaster: 0, diversity_expansion: 0 },
      diversityExpansionTriggered: false,
      diversityExpansionCandidateCount: 0,
    },
    providerHealth: 'HEALTHY' as const,
    semanticGrounding: 'disabled' as const,
  };
  const first = createSurpriseCandidateSession('same-context', result, new Date(0), 'first', () => 0);
  const second = createSurpriseCandidateSession('same-context', result, new Date(1), 'second', () => 0.999);
  assert.notDeepEqual(first.candidates.map(({ id }) => id), second.candidates.map(({ id }) => id));
});
