import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import type { DiscoveryContext } from '../src/features/discovery/context';
import {
  buildBroadNearbySearches,
  isCurrentlyOpenNearbyCandidate,
  normalizeGoogleNearbyResponse,
  validateNearbyRequest,
} from '../src/features/discovery/nearbyPlaces';
import { createDefaultDiscoveryFilters } from '../src/features/discovery/options';
import {
  getDiscoverySourceStrategy,
  getPlaceDiscoveryStrategy,
} from '../src/features/discovery/sourceStrategy';
import { isOpenEndedDiscoveryQuery } from '../src/features/discovery/searchIntelligence/intentClassifier';
import {
  createOpenDiscoveryQuestions,
  DEFAULT_OPEN_ENDED_DISCOVERY_QUERY,
  DEFAULT_OPEN_ENDED_EVENT_QUERY,
} from '../src/features/discovery/openEndedQuery';
import {
  isAroundMeCandidateVisible,
  mergeAroundMeCandidates,
  toNearbyViewportRequest,
} from '../src/features/discovery/aroundMeViewport';
import { makeRecommendation, type RecommendationContext } from '../src/features/recommendations/engine';
import { applyHardFilters } from '../src/features/recommendations/engine/filters';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const filters = createDefaultDiscoveryFilters(new Date('2030-08-20T00:00:00.000Z'));
const place = (id: string, isOpen?: boolean): PlaceCandidate => ({
  id,
  provider: 'google_places',
  providerId: id,
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: `Place ${id}`,
  category: 'Restaurant',
  latitude: -34.92,
  longitude: 138.61,
  distanceKm: 1.2,
  ...(isOpen === undefined ? {} : { isOpen }),
  tags: ['food'],
});
const event: EventCandidate = {
  id: 'event-1', provider: 'ticketmaster', providerId: 'event-1', source: 'ticketmaster_discovery',
  kind: 'EVENT', name: 'Tonight Live', category: 'Music', latitude: -34.92, longitude: 138.61,
  tags: ['event', 'music'], startsAt: '2030-08-20T01:15:00.000Z', endsAt: '2030-08-20T03:00:00.000Z', opportunityScarcity: 0.9,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
};

const context = (requireOpenNow: boolean, rejectedPlaceIds: string[] = []): RecommendationContext => ({
  discoveryIntent: createDiscoveryIntent('', filters),
  interests: [],
  maximumDistanceKm: 15,
  availableMinutes: 120,
  requestedDateTime: '2030-08-20T00:30:00.000Z',
  timeMode: requireOpenNow ? 'NOW' : 'FUTURE',
  timeZone: 'Australia/Adelaide',
  nowWindowMinutes: 180,
  partySize: 'two',
  requireOpenNow,
  rejectedPlaceIds,
});

test('empty intent stays raw-empty and routes to dedicated Surprise acquisition', async () => {
  assert.equal(createDiscoveryIntent('', filters).rawQuery, '');
  assert.equal(getPlaceDiscoveryStrategy(''), 'broad_nearby');
  assert.equal(getDiscoverySourceStrategy(''), 'events_and_places');
  assert.equal(getPlaceDiscoveryStrategy('Vegetarian food'), 'text_search');
  assert.equal(getDiscoverySourceStrategy('Vegetarian food'), 'places');

  const doScreen = await readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8');
  assert.match(doScreen, /getPlaceDiscoveryStrategy\(query\)/);
  assert.match(doScreen, /if \(getPlaceDiscoveryStrategy\(query\) === 'broad_nearby'\)[\s\S]*discoverSurpriseCandidates/);
  assert.match(doScreen, /discoverSurpriseCandidates[\s\S]*maps: googleMapsIntelligenceProvider[\s\S]*events: ticketmasterEventIntelligenceProvider/);
  assert.match(doScreen, /getDiscoverySourceStrategy\(query\)[\s\S]*ticketmasterEventIntelligenceProvider\.discover/);
  assert.match(doScreen, /placeholder="Search an idea\.\.\."/);
  assert.doesNotMatch(doScreen, /setQuery\(['"]Search an idea/);
  assert.equal((doScreen.match(/<RevealCard/g) ?? []).length, 1);
});

test('only standalone generic questions use broad events-and-places discovery', () => {
  for (const query of ['What is there to do?', ' WHAT\nSHOULD  I DO?! ', 'Anything to do...', "What's there to do?", 'What should we do?']) {
    assert.equal(isOpenEndedDiscoveryQuery(query), true, query);
    assert.equal(getPlaceDiscoveryStrategy(query), 'broad_nearby', query);
    assert.equal(getDiscoverySourceStrategy(query), 'events_and_places', query);
  }
  for (const query of ['vegetarian bakery', 'live music at the venue', 'What is there to do tonight?', 'What should I do near a beach?', '']) {
    assert.equal(isOpenEndedDiscoveryQuery(query), false, query);
    if (query) assert.equal(getPlaceDiscoveryStrategy(query), 'text_search', query);
  }
});

test('blank discovery creates separate activity and event questions from authoritative filters', () => {
  const currentNow: DiscoveryContext = {
    locationMode: 'CURRENT',
    searchCenter: { latitude: -34.9285, longitude: 138.6007, source: 'device' },
    locationLabel: 'Current location',
    timeZone: 'Australia/Adelaide',
    temporalMode: 'NOW',
    requestedDateTime: '2030-08-20T00:30:00.000Z',
    query: '',
    searchMode: 'EMPTY_SURPRISE',
    filters: null,
  };
  assert.deepEqual(createOpenDiscoveryQuestions(currentNow), {
    activities: DEFAULT_OPEN_ENDED_DISCOVERY_QUERY,
    events: DEFAULT_OPEN_ENDED_EVENT_QUERY,
  });

  const sydneyFuture: DiscoveryContext = {
    ...currentNow,
    locationMode: 'DESTINATION',
    searchCenter: { latitude: -33.8688, longitude: 151.2093, source: 'destination' },
    locationLabel: 'Sydney, New South Wales, Australia',
    placeId: 'selected-sydney',
    timeZone: 'Australia/Sydney',
    temporalMode: 'FUTURE',
    requestedDateTime: '2030-09-24T05:00:00.000Z',
  };
  const questions = createOpenDiscoveryQuestions(sydneyFuture);
  assert.match(questions.activities, /^What is there to do at 3:00 pm on Tuesday 24 September 2030 in Sydney/);
  assert.match(questions.events, /^What events are happening at 3:00 pm on Tuesday 24 September 2030 in Sydney/);
});

test('broad searches use the supplied current or destination center without provider fan-out', () => {
  const current = buildBroadNearbySearches({ latitude: -34.9285, longitude: 138.6007, maxCandidates: 20 });
  const destination = buildBroadNearbySearches({ latitude: 51.5074, longitude: -0.1278, maxCandidates: 20 });
  assert.deepEqual(current[0]?.locationRestriction.circle.center, { latitude: -34.9285, longitude: 138.6007 });
  assert.deepEqual(destination[0]?.locationRestriction.circle.center, { latitude: 51.5074, longitude: -0.1278 });
  assert.equal(current.length, 3);
  assert.equal(destination.length, 3);
});

test('broad nearby candidates with unknown optional metadata can still produce one result', () => {
  const normalized = normalizeGoogleNearbyResponse({ places: [{
    id: 'broad-1', displayName: { text: 'Broad Discovery' },
    location: { latitude: -34.92, longitude: 138.61 },
    primaryType: 'tourist_attraction', types: ['tourist_attraction'],
    currentOpeningHours: { openNow: true },
  }] }, { latitude: -34.9285, longitude: 138.6007, maxCandidates: 20 });
  assert.equal(normalized.candidates.length, 1);
  assert.equal(normalized.candidates[0]?.priceLevel, undefined);
  assert.equal(normalized.candidates[0]?.estimatedDurationMinutes, undefined);
  assert.ok(makeRecommendation(normalized.candidates, context(true), () => 0));
});

test('replacement exclusions still produce a different broad result', () => {
  const candidates = [place('one', true), place('two', true)];
  const first = makeRecommendation(candidates, context(true), () => 0);
  assert.ok(first);
  const second = makeRecommendation(candidates, context(true, [first.place.providerId]), () => 0);
  assert.ok(second);
  assert.notEqual(second.place.providerId, first.place.providerId);
});

test('confirmed-open predicate excludes closed, unknown, and permanently closed nearby places', () => {
  assert.equal(isCurrentlyOpenNearbyCandidate(place('open', true)), true);
  assert.equal(isCurrentlyOpenNearbyCandidate(place('closed', false)), false);
  assert.equal(isCurrentlyOpenNearbyCandidate(place('unknown')), false);
  assert.equal(isCurrentlyOpenNearbyCandidate({ ...place('permanent', true), businessStatus: 'CLOSED_PERMANENTLY' }), false);
});

test('strict nearby normalization retains only places confirmed open now', () => {
  const normalized = normalizeGoogleNearbyResponse({ places: [
    { id: 'open', displayName: { text: 'Open' }, location: { latitude: -34.91, longitude: 138.61 }, currentOpeningHours: { openNow: true } },
    { id: 'closed', displayName: { text: 'Closed' }, location: { latitude: -34.92, longitude: 138.62 }, currentOpeningHours: { openNow: false } },
    { id: 'unknown', displayName: { text: 'Unknown' }, location: { latitude: -34.93, longitude: 138.63 } },
    { id: 'permanent', displayName: { text: 'Permanent' }, location: { latitude: -34.94, longitude: 138.64 }, businessStatus: 'CLOSED_PERMANENTLY', currentOpeningHours: { openNow: true } },
  ] }, { latitude: -34.9, longitude: 138.6, requireConfirmedOpenNow: true });
  assert.deepEqual(normalized.candidates.map((candidate) => candidate.providerId), ['open']);
  const defaultRequest = validateNearbyRequest({ latitude: -34.9, longitude: 138.6 });
  assert.equal(defaultRequest.ok && defaultRequest.value.requireConfirmedOpenNow, true);
});

test('Around Me map and cache keep events but reject closed or unknown place state', () => {
  const open = place('open', true);
  const closed = place('closed', false);
  const unknown = place('unknown');
  assert.equal(isAroundMeCandidateVisible(open, new Date('2030-08-20T00:00:00.000Z')), true);
  assert.equal(isAroundMeCandidateVisible(closed, new Date('2030-08-20T00:00:00.000Z')), false);
  assert.equal(isAroundMeCandidateVisible(unknown, new Date('2030-08-20T00:00:00.000Z')), false);
  assert.equal(isAroundMeCandidateVisible(event, new Date('2030-08-20T00:00:00.000Z')), true);
  assert.deepEqual(
    mergeAroundMeCandidates([closed, unknown], [open, event], new Date('2030-08-20T00:00:00.000Z')),
    [open, event],
  );
  assert.equal(toNearbyViewportRequest({ latitude: -34.9, longitude: 138.6, latitudeDelta: 0.08, longitudeDelta: 0.08 }).requireConfirmedOpenNow, true);
});

test('Do open-now filtering uses current status while future plans require opening-hour evidence', () => {
  const open = place('open', true);
  const closed = place('closed', false);
  const unknown = place('unknown');
  const verifiedFuture = {
    ...closed,
    id: 'verified-future',
    providerId: 'verified-future',
    latitude: -35.05,
    longitude: 138.75,
    regularOpeningPeriods: [{
      open: { day: 2, hour: 0, minute: 0 },
      close: { day: 3, hour: 0, minute: 0 },
    }],
  };
  assert.deepEqual(applyHardFilters([open, closed, unknown], context(true)).map((candidate) => candidate.id), ['open']);
  assert.deepEqual(applyHardFilters([open, closed, unknown, verifiedFuture], context(false)).map((candidate) => candidate.id), ['verified-future']);
});

test('events are governed by schedule rather than place opening status', () => {
  assert.equal(isAroundMeCandidateVisible({ ...event, isOpen: false }, new Date('2030-08-20T00:00:00.000Z')), true);
});

test('nearby field mask, server enforcement, and client defence retain open-now metadata', async () => {
  const [google, edge, service, viewport] = await Promise.all([
    readFile(resolve(directory, '../src/features/discovery/googlePlaces.ts'), 'utf8'),
    readFile(resolve(directory, '../supabase/functions/discover-nearby/index.ts'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/aroundMeService.ts'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/aroundMeViewport.ts'), 'utf8'),
  ]);
  assert.match(google, /places\.currentOpeningHours\.openNow/);
  assert.match(edge, /normalizeGoogleNearbyResponses\(payloads, validated\.value\)/);
  assert.match(service, /request\.requireConfirmedOpenNow[\s\S]*isCurrentlyOpenNearbyCandidate/);
  assert.match(viewport, /isAroundMeCandidateVisible/);
});
