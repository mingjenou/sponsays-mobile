import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildDiscoveryContextCacheKey } from '../src/features/discovery/cacheKey';
import {
  createDoDiscoveryContext,
  createMapViewportDiscoveryContext,
  rebaseDoDiscoveryContext,
} from '../src/features/discovery/context';
import { createMapViewportSearchContext, type DiscoverySearchContext } from '../src/features/discovery/destination';
import { mapDiscoveryContextToSessionFields } from '../src/features/discovery/intent';
import { createDefaultDiscoveryFilters } from '../src/features/discovery/options';
import { buildDiscoveryProviderRequests } from '../src/features/discovery/providerRequests';
import { toEventSearchRequest } from '../src/features/discovery/ticketmaster';
import type { DiscoveryFilters } from '../src/features/discovery/types';
import { createRecommendationContext } from '../src/features/recommendations/recommendationContext';

const directory = dirname(fileURLToPath(import.meta.url));
const melbourneSearch: DiscoverySearchContext = {
  mode: 'destination', source: 'destination', label: 'Melbourne, VIC', placeId: 'melbourne-id',
  latitude: -37.8136, longitude: 144.9631, timeZone: 'Australia/Melbourne',
};
const melbourneFilters: DiscoveryFilters = {
  ...createDefaultDiscoveryFilters(new Date('2030-08-20T00:00:00.000Z')),
  location: {
    mode: 'destination', label: melbourneSearch.label, placeId: melbourneSearch.placeId!,
    latitude: melbourneSearch.latitude, longitude: melbourneSearch.longitude, timeZone: melbourneSearch.timeZone,
  },
  timeMode: 'FUTURE',
  requestedLocalDate: '2030-08-20',
  requestedLocalTime: '19:00',
  requestedDateTime: '2030-08-20T09:00:00.000Z',
};

test('event transport uses whole seconds without moving the shared decision clock', () => {
  const instant = '2030-08-20T13:59:59.999Z';
  const context = createDoDiscoveryContext(melbourneSearch, '', {
    ...melbourneFilters, timeMode: 'NOW', requestedDateTime: instant,
  })!;
  const requests = buildDiscoveryProviderRequests({
    context, radiusMeters: 20_000, maxCandidates: 20, availabilityMinutes: 180, nowWindowMinutes: 180,
  });
  assert.deepEqual(toEventSearchRequest(Object.freeze(requests.events)), {
    ...requests.events, requestedDateTime: '2030-08-20T13:59:59.000Z',
  });
  assert.equal(context.requestedDateTime, instant);
  assert.equal(requests.events.requestedDateTime, instant);
  assert.equal(requests.places.requestedDateTime, instant);
  const future = { ...requests.events, timeMode: 'FUTURE' as const, requestedDateTime: melbourneFilters.requestedDateTime };
  assert.deepEqual(toEventSearchRequest(future), future);
  assert.throws(() => toEventSearchRequest({ ...future, requestedDateTime: 'invalid' }), RangeError);
});

test('one Melbourne DiscoveryContext drives providers, recommendation controls, sessions, and cache', () => {
  const context = createDoDiscoveryContext(melbourneSearch, '', melbourneFilters)!;
  assert.deepEqual(
    [context.locationMode, context.locationLabel, context.placeId, context.timeZone],
    ['DESTINATION', 'Melbourne, VIC', 'melbourne-id', 'Australia/Melbourne'],
  );
  const requests = buildDiscoveryProviderRequests({
    context, radiusMeters: 20_000, maxCandidates: 20, availabilityMinutes: 180, nowWindowMinutes: 180,
  });
  for (const request of [requests.nearby, requests.places, requests.events]) {
    assert.deepEqual([request.latitude, request.longitude], [-37.8136, 144.9631]);
  }
  assert.equal(requests.events.destinationTimeZone, 'Australia/Melbourne');
  assert.equal(requests.events.requestedDateTime, '2030-08-20T09:00:00.000Z');
  assert.equal('partySize' in requests.places, false);

  const recommendation = createRecommendationContext({
    discoveryContext: context,
    maximumDistanceKm: 20,
    rejectedPlaceIds: ['already-shown'],
    recentRecommendations: [],
  })!;
  assert.equal(recommendation.discoveryIntent.filters.location.mode, 'destination');
  assert.deepEqual(recommendation.rejectedPlaceIds, ['already-shown']);

  const session = mapDiscoveryContextToSessionFields(context, 20)!;
  assert.deepEqual(
    [session.searchLatitude, session.searchLongitude, session.searchLocationLabel, session.searchTimezone],
    [-37.8136, 144.9631, 'Melbourne, VIC', 'Australia/Melbourne'],
  );
  const cacheKey = buildDiscoveryContextCacheKey({ authIdentity: 'user', context, radiusKm: 20 });
  assert.equal(cacheKey, buildDiscoveryContextCacheKey({ authIdentity: 'user', context, radiusKm: 20 }));
});

test('a mismatched or stale destination cannot become a DiscoveryContext', () => {
  assert.equal(createDoDiscoveryContext(
    { ...melbourneSearch, latitude: -34.9285, longitude: 138.6007 },
    '',
    melbourneFilters,
  ), undefined);
  assert.equal(createDoDiscoveryContext(
    { ...melbourneSearch, placeId: 'old-selection' },
    '',
    melbourneFilters,
  ), undefined);
});

test('query, filters, radius, and location all invalidate the authoritative cache identity', () => {
  assert.equal(melbourneFilters.location.mode, 'destination');
  if (melbourneFilters.location.mode !== 'destination') throw new Error('Expected destination fixture.');
  const context = createDoDiscoveryContext(melbourneSearch, '', melbourneFilters)!;
  const base = buildDiscoveryContextCacheKey({ authIdentity: 'user', context, radiusKm: 20 });
  const withQuery = rebaseDoDiscoveryContext(context, 'coffee', melbourneFilters)!;
  const withBudget = rebaseDoDiscoveryContext(
    context,
    '',
    { ...melbourneFilters, budget: '$$' },
  )!;
  assert.notEqual(base, buildDiscoveryContextCacheKey({ authIdentity: 'user', context: withQuery, radiusKm: 20 }));
  assert.notEqual(base, buildDiscoveryContextCacheKey({ authIdentity: 'user', context: withBudget, radiusKm: 20 }));
  assert.notEqual(base, buildDiscoveryContextCacheKey({ authIdentity: 'user', context, radiusKm: 10 }));
  assert.equal(
    rebaseDoDiscoveryContext(context, '', { ...melbourneFilters, location: {
      ...melbourneFilters.location,
      placeId: 'different-destination',
    } }),
    undefined,
  );
});

test('map viewport is explicit and cannot inherit destination filters', () => {
  const search = createMapViewportSearchContext(35.6762, 139.6503, 'Asia/Tokyo')!;
  const context = createMapViewportDiscoveryContext(search, '2030-08-20T00:00:00.000Z')!;
  assert.deepEqual(
    [context.locationMode, context.searchCenter.latitude, context.searchCenter.longitude, context.timeZone, context.filters],
    ['MAP_VIEWPORT', 35.6762, 139.6503, 'Asia/Tokyo', null],
  );
  assert.equal(createMapViewportDiscoveryContext(melbourneSearch, '2030-08-20T00:00:00.000Z'), undefined);
});

test('semantic and environmental intelligence stay disabled while route keeps a safe disabled adapter', async () => {
  const [maps, routes, environment] = await Promise.all([
    readFile(resolve(directory, '../src/features/discovery/mapIntelligence.ts'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/routeIntelligence.ts'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/environmentalContext.ts'), 'utf8'),
  ]);
  assert.match(maps, /semantic: disabledMapsGroundingAdapter/);
  assert.match(maps, /status: 'disabled'/);
  assert.match(maps, /semanticGrounding: 'disabled'/);
  assert.match(routes, /id: 'disabled-route-intelligence'/);
  assert.match(routes, /status: 'disabled'/);
  assert.match(routes, /errorCode: 'ROUTE_UNAVAILABLE'/);
  assert.match(environment, /status: 'disabled'/);
  assert.match(environment, /async getContext\(\) \{ return undefined; \}/);
});

test('screens consume context-aware intelligence rather than direct Google or Ticketmaster services', async () => {
  const [doScreen, aroundMe, acquisition, architecture] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/aroundMeAcquisition.ts'), 'utf8'),
    readFile(resolve(directory, '../docs/discovery-intelligence.md'), 'utf8'),
  ]);
  assert.match(doScreen, /createDoDiscoveryContext/);
  assert.match(doScreen, /googleMapsIntelligenceProvider\.discoverStructured/);
  assert.match(doScreen, /ticketmasterEventIntelligenceProvider\.discover/);
  assert.doesNotMatch(doScreen, /from ['"]@\/src\/features\/discovery\/(?:aroundMeService|discoveryService|eventDiscoveryService)['"]/);
  assert.match(aroundMe, /acquireAroundMeViewport\(\{/);
  assert.match(acquisition, /createMapViewportDiscoveryContext/);
  assert.match(acquisition, /semanticGrounding: places\.semanticGrounding/);
  assert.doesNotMatch(aroundMe, /from ['"]@\/src\/features\/discovery\/(?:aroundMeService|eventDiscoveryService)['"]/);
  assert.match(architecture, /Hard signals exclude/);
  assert.match(architecture, /Calls added by Task 4B\.10: \*\*zero\*\*/);
  assert.match(architecture, /Routes: enrich only a small finalist pool/);
});
