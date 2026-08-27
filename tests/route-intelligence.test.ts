import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import type { DiscoveryContext } from '../src/features/discovery/context';
import {
  evaluateRouteFeasibility,
  getAuthoritativePhysicalRouteOrigin,
  MAX_ROUTE_FINALISTS,
  RouteResultMemoryCache,
  type RouteFeasibilityFinalist,
} from '../src/features/discovery/routeFeasibilityCoordinator';
import {
  assessRouteArrivalFeasibility,
  type RouteIntelligenceProvider,
  type RouteIntelligenceResult,
} from '../src/features/discovery/routeIntelligence';
import {
  parseRouteFunctionPayload,
  SupabaseRouteIntelligenceProvider,
} from '../src/features/discovery/supabaseRouteIntelligenceProvider';
import {
  buildGoogleRouteRequestBody,
  executeGoogleRoute,
  GOOGLE_ROUTES_ENDPOINT,
  GOOGLE_ROUTES_FIELD_MASK,
  GOOGLE_ROUTES_UPSTREAM_TIMEOUT_MS,
  parseGoogleDurationMinutes,
  validateGoogleRouteRequest,
  type GoogleRouteRequest,
} from '../supabase/functions/_shared/googleRoutes';

const directory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(directory, '..');
const at = (time: string): string => `2030-08-20T${time}:00.000Z`;

const routeRequest = (overrides: Partial<GoogleRouteRequest> = {}): GoogleRouteRequest => ({
  origin: { latitude: -34.9285, longitude: 138.6007 },
  destination: { latitude: -34.9212, longitude: 138.5995 },
  travelMode: 'DRIVE',
  departureTime: at('08:20'),
  ...overrides,
});

const context = (
  locationMode: DiscoveryContext['locationMode'] = 'CURRENT',
  source: DiscoveryContext['searchCenter']['source'] = 'device',
): DiscoveryContext => ({
  locationMode,
  searchCenter: { latitude: -34.9285, longitude: 138.6007, source },
  locationLabel: locationMode === 'CURRENT' ? 'Current location' : 'Adelaide',
  timeZone: 'Australia/Adelaide',
  temporalMode: 'NOW',
  requestedDateTime: at('08:20'),
  query: '',
  searchMode: locationMode === 'MAP_VIEWPORT' ? 'MAP_BROWSE' : 'EMPTY_SURPRISE',
  filters: null,
});

const finalists = (count: number): RouteFeasibilityFinalist[] => Array.from({ length: count }, (_, index) => ({
  kind: index === 0 ? 'EVENT' : 'PLACE',
  destination: { latitude: -34.92 + index * 0.001, longitude: 138.59 + index * 0.001 },
  ...(index === 0 ? { eventStartsAt: at('09:00') } : { availableMinutes: 60 }),
  distanceKm: index + 1,
}));

const successfulRoute = (overrides: Partial<RouteIntelligenceResult> = {}): RouteIntelligenceResult => ({
  distanceMeters: 2500,
  durationMinutes: 20,
  arrivalTime: at('08:40'),
  requestedAt: at('08:20'),
  travelMode: 'DRIVE',
  provider: 'google-routes',
  ...overrides,
});

const successfulProvider = (onCall?: () => void): RouteIntelligenceProvider => ({
  id: 'google-routes',
  status: 'available',
  async getRoute() {
    onCall?.();
    return { status: 'SUCCESS', route: successfulRoute(), providerStatus: 'HEALTHY', latencyMs: 25 };
  },
});

test('Routes secret, endpoint and authenticated Edge boundary remain server-only', async () => {
  const [edge, shared, client, envExample, config] = await Promise.all([
    readFile(resolve(repositoryRoot, 'supabase/functions/compute-route/index.ts'), 'utf8'),
    readFile(resolve(repositoryRoot, 'supabase/functions/_shared/googleRoutes.ts'), 'utf8'),
    readFile(resolve(repositoryRoot, 'src/features/discovery/supabaseRouteIntelligenceProvider.ts'), 'utf8'),
    readFile(resolve(repositoryRoot, '.env.example'), 'utf8'),
    readFile(resolve(repositoryRoot, 'supabase/config.toml'), 'utf8'),
  ]);
  assert.match(edge, /Deno\.env\.get\('GOOGLE_ROUTES_API_KEY'\)/);
  assert.match(edge, /request\.method !== 'POST'/);
  assert.match(edge, /auth\.getUser\(\)/);
  assert.match(config, /\[functions\.compute-route\][\s\S]*verify_jwt = true/);
  assert.doesNotMatch(`${client}\n${envExample}`, /EXPO_PUBLIC_GOOGLE_ROUTES_API_KEY|GOOGLE_ROUTES_API_KEY/);
  assert.doesNotMatch(client, /routes\.googleapis\.com|X-Goog-Api-Key|X-Goog-FieldMask/);
  assert.match(shared, /routes\.googleapis\.com\/directions\/v2:computeRoutes/);
});

test('route request validation accepts exactly one bounded origin and destination', () => {
  assert.equal(validateGoogleRouteRequest(routeRequest()).ok, true);
  [
    { ...routeRequest(), upstreamUrl: 'https://attacker.test' },
    { ...routeRequest(), headers: { authorization: 'secret' } },
    { ...routeRequest(), fieldMask: '*' },
    { ...routeRequest(), page: 2 },
    { ...routeRequest(), waypoints: [{ latitude: 1, longitude: 2 }] },
    { ...routeRequest(), origins: [routeRequest().origin] },
    { ...routeRequest(), origin: [routeRequest().origin] },
    { ...routeRequest(), origin: { latitude: 91, longitude: 0 } },
    { ...routeRequest(), destination: { latitude: 0, longitude: -181 } },
    { ...routeRequest(), departureTime: 'tomorrow morning' },
    { ...routeRequest(), travelMode: 'FLY' },
  ].forEach((request) => assert.equal(validateGoogleRouteRequest(request).ok, false));
});

test('Google request uses only the required field mask and mode-compatible options', () => {
  assert.equal(GOOGLE_ROUTES_ENDPOINT, 'https://routes.googleapis.com/directions/v2:computeRoutes');
  assert.equal(GOOGLE_ROUTES_FIELD_MASK, 'routes.duration,routes.distanceMeters');
  assert.equal(GOOGLE_ROUTES_UPSTREAM_TIMEOUT_MS, 8_000);
  const drive = buildGoogleRouteRequestBody(routeRequest());
  assert.equal(drive.routingPreference, 'TRAFFIC_AWARE');
  assert.equal(drive.departureTime, at('08:20'));
  assert.equal('computeAlternativeRoutes' in drive, false);
  const walk = buildGoogleRouteRequestBody(routeRequest({ travelMode: 'WALK' }));
  assert.equal('routingPreference' in walk, false);
  assert.equal('departureTime' in walk, false);
  assert.equal('polyline' in walk, false);
});

test('Google duration and first valid route normalize conservatively with arrival time', async () => {
  assert.equal(parseGoogleDurationMinutes('125s'), 3);
  assert.equal(parseGoogleDurationMinutes('123.5s'), 3);
  assert.equal(parseGoogleDurationMinutes('125'), undefined);
  let capturedUrl = '';
  let capturedInit: RequestInit | undefined;
  const result = await executeGoogleRoute(routeRequest(), 'server-secret', {
    now: () => new Date(at('08:20')),
    fetcher: async (url, init) => {
      capturedUrl = String(url);
      capturedInit = init;
      return Response.json({ routes: [
        { duration: 'bad', distanceMeters: 1 },
        { duration: '125s', distanceMeters: 2345 },
      ] });
    },
  });
  assert.equal(capturedUrl, GOOGLE_ROUTES_ENDPOINT);
  assert.equal(new Headers(capturedInit?.headers).get('X-Goog-FieldMask'), GOOGLE_ROUTES_FIELD_MASK);
  assert.equal(new Headers(capturedInit?.headers).get('X-Goog-Api-Key'), 'server-secret');
  assert.equal(String(capturedInit?.body).includes('server-secret'), false);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.route.distanceMeters, 2345);
    assert.equal(result.route.durationMinutes, 3);
    assert.equal(result.route.arrivalTime, at('08:23'));
    assert.equal(result.route.provider, 'google-routes');
  }
});

test('no route, rate limit, abort and malformed payload map to safe bounded states', async () => {
  const empty = await executeGoogleRoute(routeRequest(), 'secret', {
    fetcher: async () => Response.json({ routes: [] }),
  });
  assert.equal(empty.ok ? undefined : empty.code, 'ROUTE_UNAVAILABLE');
  const limited = await executeGoogleRoute(routeRequest(), 'secret', {
    fetcher: async () => new Response('account detail', { status: 429 }),
  });
  assert.equal(limited.ok ? undefined : limited.code, 'PROVIDER_RATE_LIMITED');
  const abort = Object.assign(new Error('upstream internals'), { name: 'AbortError' });
  const timedOut = await executeGoogleRoute(routeRequest(), 'secret', {
    fetcher: async () => { throw abort; },
  });
  assert.equal(timedOut.ok ? undefined : timedOut.code, 'PROVIDER_TIMEOUT');
  const malformed = await executeGoogleRoute(routeRequest(), 'secret', {
    fetcher: async () => Response.json({ routes: [{ duration: 'soon', distanceMeters: 'far' }] }),
  });
  assert.equal(malformed.ok ? undefined : malformed.code, 'PROVIDER_ERROR');
  assert.ok([empty, limited, timedOut, malformed].every((result) =>
    result.ok || !JSON.stringify(result).includes('account detail')));
});

test('client provider invokes only compute-route and safely normalizes its response', async () => {
  let invocation: { name: string; body: Readonly<Record<string, unknown>> } | undefined;
  let tick = 100;
  const provider = new SupabaseRouteIntelligenceProvider({
    now: () => { tick += 10; return tick; },
    invoke: async (name, options) => {
      invocation = { name, body: options.body };
      return {
        data: { route: successfulRoute(), health: 'HEALTHY', provider: 'google-routes' },
        error: null,
      };
    },
  });
  const result = await provider.getRoute(routeRequest());
  assert.equal(invocation?.name, 'compute-route');
  assert.deepEqual(Object.keys(invocation?.body ?? {}).sort(), ['departureTime', 'destination', 'origin', 'travelMode']);
  assert.equal(result.status, 'SUCCESS');
  if (result.status === 'SUCCESS') assert.equal(result.route.durationMinutes, 20);
  assert.equal(parseRouteFunctionPayload({ route: { ...successfulRoute(), durationMinutes: 1.5 } }), undefined);
});

test('client provider preserves safe server error distinctions without raw bodies', async () => {
  for (const code of [
    'UNAUTHENTICATED', 'INVALID_REQUEST', 'PROVIDER_NOT_CONFIGURED', 'PROVIDER_RATE_LIMITED',
    'PROVIDER_TIMEOUT', 'PROVIDER_ERROR', 'ROUTE_UNAVAILABLE',
  ] as const) {
    const provider = new SupabaseRouteIntelligenceProvider({
      invoke: async () => ({
        data: { error: { code, message: 'raw upstream body' }, health: 'DEGRADED' },
        error: new Error('request failed'),
      }),
    });
    const result = await provider.getRoute(routeRequest());
    assert.equal(result.status, 'FAILED');
    if (result.status === 'FAILED') assert.equal(result.errorCode, code);
    assert.equal(JSON.stringify(result).includes('raw upstream body'), false);
  }
});

test('fixed event feasibility uses route arrival plus the ten-minute safety buffer', () => {
  const route = successfulRoute({ arrivalTime: at('18:40'), requestedAt: at('18:20') });
  const feasible = assessRouteArrivalFeasibility({
    route,
    candidateKind: 'EVENT',
    eventStartsAt: at('19:00'),
    requestedDateTime: at('18:20'),
  });
  assert.equal(feasible.arrivalAt, at('18:40'));
  assert.equal(feasible.feasible, true);
  assert.equal(feasible.estimatedTravelMinutes, 20);
  const late = assessRouteArrivalFeasibility({
    route,
    candidateKind: 'EVENT',
    eventStartsAt: at('18:45'),
    requestedDateTime: at('18:20'),
  });
  assert.equal(late.feasible, false);
  assert.equal(late.source, 'ROUTE');
});

test('place feasibility subtracts only one-way travel and safety buffer from Available For', () => {
  const enough = assessRouteArrivalFeasibility({
    route: successfulRoute({ durationMinutes: 15 }),
    candidateKind: 'PLACE',
    availableMinutes: 60,
    requestedDateTime: at('18:20'),
  });
  assert.equal(enough.remainingUsableMinutes, 35);
  assert.equal(enough.feasible, true);
  const consumed = assessRouteArrivalFeasibility({
    route: successfulRoute({ durationMinutes: 15 }),
    candidateKind: 'ACTIVITY',
    availableMinutes: 20,
    requestedDateTime: at('18:20'),
  });
  assert.equal(consumed.remainingUsableMinutes, 0);
  assert.equal(consumed.feasible, false);
});

test('only CURRENT plus device source is an authoritative physical route origin', () => {
  assert.deepEqual(getAuthoritativePhysicalRouteOrigin(context('CURRENT', 'device')), {
    latitude: -34.9285,
    longitude: 138.6007,
  });
  assert.equal(getAuthoritativePhysicalRouteOrigin(context('CURRENT', 'demo')), undefined);
  assert.equal(getAuthoritativePhysicalRouteOrigin(context('DESTINATION', 'destination')), undefined);
  assert.equal(getAuthoritativePhysicalRouteOrigin(context('MAP_VIEWPORT', 'map_viewport')), undefined);
});

test('coordinator never routes fallback, destination or map origins', async () => {
  for (const [locationMode, source] of [
    ['CURRENT', 'demo'],
    ['DESTINATION', 'destination'],
    ['MAP_VIEWPORT', 'map_viewport'],
  ] as const) {
    let calls = 0;
    const result = await evaluateRouteFeasibility({
      context: context(locationMode, source),
      finalists: finalists(2),
      provider: successfulProvider(() => { calls += 1; }),
      travelMode: 'DRIVE',
      maximumDistanceKm: 20,
      cache: new RouteResultMemoryCache(),
    });
    assert.equal(calls, 0);
    assert.equal(result.authoritativeOrigin, false);
    assert.ok(result.evaluations.every(({ route }) => route === undefined));
  }
});

test('one coordinator operation cannot exceed three finalist route calls and never retries', async () => {
  let calls = 0;
  const result = await evaluateRouteFeasibility({
    context: context(),
    finalists: finalists(6),
    provider: successfulProvider(() => { calls += 1; }),
    travelMode: 'DRIVE',
    departureTime: at('08:20'),
    maximumDistanceKm: 20,
    maximumFinalists: 100,
    cache: new RouteResultMemoryCache(),
  });
  assert.equal(MAX_ROUTE_FINALISTS, 3);
  assert.equal(result.budget, 3);
  assert.equal(result.routeCalls, 3);
  assert.equal(calls, 3);
  assert.equal(result.evaluations.length, 6);

  let failureCalls = 0;
  const failedProvider: RouteIntelligenceProvider = {
    id: 'google-routes', status: 'available',
    async getRoute() {
      failureCalls += 1;
      return { status: 'FAILED', errorCode: 'PROVIDER_TIMEOUT', providerStatus: 'DEGRADED', latencyMs: 8000 };
    },
  };
  await evaluateRouteFeasibility({
    context: context(), finalists: finalists(3), provider: failedProvider, travelMode: 'DRIVE',
    maximumDistanceKm: 20, cache: new RouteResultMemoryCache(),
  });
  assert.equal(failureCalls, 3);
});

test('successful route evidence uses a short in-memory cache without another provider call', async () => {
  let calls = 0;
  const cache = new RouteResultMemoryCache();
  const input = {
    context: context(),
    finalists: finalists(1),
    provider: successfulProvider(() => { calls += 1; }),
    travelMode: 'DRIVE' as const,
    departureTime: at('08:20'),
    maximumDistanceKm: 20,
    cache,
  };
  const first = await evaluateRouteFeasibility(input);
  const second = await evaluateRouteFeasibility(input);
  assert.equal(calls, 1);
  assert.equal(first.evaluations[0]?.diagnostics.cacheHit, false);
  assert.equal(second.evaluations[0]?.diagnostics.cacheHit, true);
  assert.deepEqual(Object.keys(second.evaluations[0]?.diagnostics ?? {}).sort(), [
    'cacheHit', 'confidence', 'distanceMeters', 'durationMinutes', 'feasibility', 'latencyMs',
    'provider', 'providerStatus', 'source', 'travelMode',
  ]);
});

test('route evidence remains transient and unconnected to stable recommendation paths', async () => {
  const [coordinator, provider, doScreen, aroundMe, surprise, decisionPolicy, webGateway] = await Promise.all([
    readFile(resolve(repositoryRoot, 'src/features/discovery/routeFeasibilityCoordinator.ts'), 'utf8'),
    readFile(resolve(repositoryRoot, 'src/features/discovery/supabaseRouteIntelligenceProvider.ts'), 'utf8'),
    readFile(resolve(repositoryRoot, 'app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(repositoryRoot, 'app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(repositoryRoot, 'src/features/discovery/surpriseDiscovery.ts'), 'utf8'),
    readFile(resolve(repositoryRoot, 'src/features/recommendations/decisionPolicy.ts'), 'utf8'),
    readFile(resolve(repositoryRoot, 'src/features/discovery/searchIntelligence/supabaseWebSearchGateway.ts'), 'utf8'),
  ]);
  assert.doesNotMatch(`${coordinator}\n${provider}`, /AsyncStorage|\.from\(|insert\(|upsert\(|analytics\.|console\./);
  [doScreen, aroundMe, surprise, decisionPolicy, webGateway].forEach((source) => {
    assert.doesNotMatch(source, /routeFeasibilityCoordinator|SupabaseRouteIntelligenceProvider/);
  });
  assert.doesNotMatch(webGateway, /latitude|longitude.*compute-route|GOOGLE_ROUTES_API_KEY/);
});
