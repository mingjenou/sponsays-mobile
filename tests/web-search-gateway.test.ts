import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildBraveProviderQuery,
  buildBraveSearchUrl,
  capWebSearchQuery,
  executeBraveWebSearch,
  mapFreshnessRequirementToBrave,
  MAX_WEB_QUERY_CHARACTERS,
  MAX_WEB_QUERY_WORDS,
  normalizeBraveWebResults,
  parseSafeWebResultUrl,
  validateBraveWebSearchRequest,
  type BraveWebSearchRequest,
} from '../supabase/functions/_shared/braveWebSearch';
import {
  clearCurrentCoarseLocalityCache,
  normalizeReverseGeocodedLocality,
  resolveCurrentCoarseLocality,
} from '../src/features/discovery/coarseLocality';
import type { DiscoveryContext } from '../src/features/discovery/context';
import { resolveDiscoverySearchContext } from '../src/features/discovery/destination';
import {
  createResolvedSearchRequest,
  createSearchPlan,
  orchestrateSearch,
  type WebSearchGateway,
} from '../src/features/discovery/searchIntelligence';
import { SupabaseWebSearchGateway } from '../src/features/discovery/searchIntelligence/supabaseWebSearchGateway';

const directory = dirname(fileURLToPath(import.meta.url));
const now = new Date('2030-08-20T02:30:00.000Z');

const context = (overrides: Partial<DiscoveryContext> = {}): DiscoveryContext => ({
  locationMode: 'DESTINATION',
  searchCenter: { latitude: -34.9285, longitude: 138.6007, source: 'destination' },
  locationLabel: 'Adelaide, South Australia, Australia',
  placeId: 'adelaide',
  coarseLocality: { localityLabel: 'Adelaide', regionLabel: 'South Australia', countryCode: 'AU' },
  timeZone: 'Australia/Adelaide',
  temporalMode: 'NOW',
  requestedDateTime: now.toISOString(),
  query: 'what is on tonight',
  searchMode: 'TYPED_INTENT',
  filters: null,
  ...overrides,
});

const request = (overrides: Partial<BraveWebSearchRequest> = {}): BraveWebSearchRequest => ({
  query: 'live music Current location tonight',
  timeWindow: {
    startsAt: '2030-08-20T08:00:00.000Z',
    endsAt: '2030-08-20T13:59:00.000Z',
    timeZone: 'Australia/Adelaide',
    dateKey: '2030-08-20',
    label: 'tonight',
  },
  freshnessRequirement: 'LIVE',
  geographyStrategy: 'PRIMARY',
  coarseLocality: { localityLabel: 'Adelaide', regionLabel: 'South Australia', countryCode: 'AU' },
  countryCode: 'AU',
  searchLanguage: 'en',
  maxResults: 8,
  ...overrides,
});

test('Brave API key and authentication stay in the server-only Edge Function', async () => {
  const [edge, client, config] = await Promise.all([
    readFile(resolve(directory, '../supabase/functions/discover-web/index.ts'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/searchIntelligence/supabaseWebSearchGateway.ts'), 'utf8'),
    readFile(resolve(directory, '../supabase/config.toml'), 'utf8'),
  ]);
  assert.match(edge, /Deno\.env\.get\('BRAVE_SEARCH_API_KEY'\)/);
  assert.match(edge, /authClient\.auth\.getUser\(\)/);
  assert.match(edge, /request\.method !== 'POST'/);
  assert.match(config, /\[functions\.discover-web\][\s\S]*verify_jwt = true/);
  assert.doesNotMatch(client, /BRAVE_SEARCH_API_KEY|X-Subscription-Token|api\.search\.brave\.com/);
  const trackedSources = await readFile(resolve(directory, '../.env.example'), 'utf8');
  assert.doesNotMatch(trackedSources, /EXPO_PUBLIC_(BRAVE|WEB_SEARCH)/);
});

test('bounded request validation rejects arbitrary proxy fields and caps query text', () => {
  const longQuery = Array.from({ length: 70 }, (_, index) => `word${index}`).join(' ');
  const capped = capWebSearchQuery(longQuery);
  assert.ok(capped.length <= MAX_WEB_QUERY_CHARACTERS);
  assert.ok(capped.split(' ').length <= MAX_WEB_QUERY_WORDS);
  const validated = validateBraveWebSearchRequest({ ...request(), query: longQuery });
  assert.equal(validated.ok, true);
  if (validated.ok) assert.equal(validated.queryWasTrimmed, true);
  assert.equal(validateBraveWebSearchRequest({ ...request(), upstreamUrl: 'https://attacker.test' }).ok, false);
  assert.equal(validateBraveWebSearchRequest({ ...request(), latitude: -34.9, longitude: 138.6 }).ok, false);
});

test('result count is bounded to ten and no pagination is accepted', () => {
  assert.equal(validateBraveWebSearchRequest({ ...request(), maxResults: 10 }).ok, true);
  assert.equal(validateBraveWebSearchRequest({ ...request(), maxResults: 11 }).ok, false);
  assert.equal(validateBraveWebSearchRequest({ ...request(), page: 2 }).ok, false);
  const url = new URL(buildBraveSearchUrl(request({ maxResults: 10 })));
  assert.equal(url.searchParams.get('count'), '10');
  assert.equal(url.searchParams.has('offset'), false);
});

test('freshness policy maps to bounded Brave page-age filters', () => {
  assert.equal(mapFreshnessRequirementToBrave('LIVE'), 'pd');
  assert.equal(mapFreshnessRequirementToBrave('CURRENT_DAY'), 'pd');
  assert.equal(mapFreshnessRequirementToBrave('RECENT'), 'pw');
  assert.equal(mapFreshnessRequirementToBrave('STABLE'), 'pm');
});

test('verified destination country and the required safe search policy reach Brave', () => {
  const url = new URL(buildBraveSearchUrl(request()));
  assert.equal(url.searchParams.get('country'), 'AU');
  assert.equal(url.searchParams.get('result_filter'), 'web');
  assert.equal(url.searchParams.get('safesearch'), 'strict');
  assert.equal(url.searchParams.get('spellcheck'), 'true');
  assert.equal(url.searchParams.get('freshness'), 'pd');
});

test('verified destination metadata reaches the existing context without another lookup', async () => {
  const resolved = await resolveDiscoverySearchContext({
    mode: 'destination',
    label: 'Adelaide, South Australia, Australia',
    latitude: -34.9285,
    longitude: 138.6007,
    placeId: 'adelaide',
    timeZone: 'Australia/Adelaide',
    localityLabel: 'Adelaide',
    regionLabel: 'South Australia',
    countryCode: 'AU',
  }, {
    getCurrentLocation: async () => { throw new Error('destination must not resolve current location'); },
    resolveCurrentTimeZone: async () => { throw new Error('destination must reuse its verified timezone'); },
  });
  assert.deepEqual(resolved?.coarseLocality, {
    localityLabel: 'Adelaide',
    regionLabel: 'South Australia',
    countryCode: 'AU',
  });
});

test('structured wider geography uses only the verified region framing', () => {
  const query = buildBraveProviderQuery(request({ geographyStrategy: 'WIDER_WITHIN_PRODUCT_CAP' }));
  assert.match(query, /South Australia/);
  assert.doesNotMatch(query, /Current location/);
});

test('current-location gateway sends coarse locality but never coordinates', async () => {
  let capturedBody: Readonly<Record<string, unknown>> | undefined;
  const currentContext = context({
    locationMode: 'CURRENT',
    searchCenter: { latitude: -34.9285, longitude: 138.6007, source: 'device' },
    locationLabel: 'Current location',
    placeId: undefined,
    coarseLocality: undefined,
  });
  const gateway = new SupabaseWebSearchGateway({
    context: currentContext,
    resolveCurrentLocality: async () => ({ localityLabel: 'Adelaide', regionLabel: 'South Australia', countryCode: 'AU' }),
    invoke: async (_name, options) => {
      capturedBody = options.body;
      return { data: { leads: [], health: 'HEALTHY', diagnostics: { freshnessFilter: 'pd' } }, error: null };
    },
  });
  const plan = createSearchPlan(createResolvedSearchRequest('what is on tonight', currentContext, 'QUICK', now));
  const result = await gateway.search(plan.plannedQueries[0]!);
  assert.equal(result.status, 'SUCCESS');
  assert.ok(capturedBody);
  assert.equal('latitude' in capturedBody!, false);
  assert.equal('longitude' in capturedBody!, false);
  assert.equal(JSON.stringify(capturedBody).includes('-34.9285'), false);
  assert.doesNotMatch(String(capturedBody!.query), /Current location/i);
  assert.deepEqual(capturedBody!.coarseLocality, { localityLabel: 'Adelaide', regionLabel: 'South Australia', countryCode: 'AU' });
});

test('unresolved literal Current location returns LOCALITY_UNAVAILABLE without invoking Edge', async () => {
  let calls = 0;
  const currentContext = context({
    locationMode: 'CURRENT',
    searchCenter: { latitude: -34.9285, longitude: 138.6007, source: 'device' },
    locationLabel: 'Current location',
    placeId: undefined,
    coarseLocality: undefined,
  });
  const gateway = new SupabaseWebSearchGateway({
    context: currentContext,
    resolveCurrentLocality: async () => undefined,
    invoke: async () => { calls += 1; return { data: null, error: null }; },
  });
  const plan = createSearchPlan(createResolvedSearchRequest('events tonight', currentContext, 'QUICK', now));
  const result = await gateway.search(plan.plannedQueries[0]!);
  assert.equal(result.errorCode, 'LOCALITY_UNAVAILABLE');
  assert.equal(result.providerHealth, 'DEGRADED');
  assert.equal(calls, 0);
});

test('reverse geocoding uses already-authorised location and retains only coarse fields briefly', async () => {
  clearCurrentCoarseLocalityCache();
  let permissionChecks = 0;
  let reverseCalls = 0;
  const currentContext = context({
    locationMode: 'CURRENT',
    searchCenter: { latitude: -34.9285, longitude: 138.6007, source: 'device' },
    locationLabel: 'Current location',
  });
  const dependencies = {
    getPermission: async () => { permissionChecks += 1; return { granted: true }; },
    reverseGeocode: async () => {
      reverseCalls += 1;
      return [{ city: 'Adelaide', district: null, subregion: null, region: 'South Australia', isoCountryCode: 'au' }] as never;
    },
    now: () => now.getTime(),
  };
  const first = await resolveCurrentCoarseLocality(currentContext, dependencies);
  const second = await resolveCurrentCoarseLocality(currentContext, dependencies);
  assert.deepEqual(first, { localityLabel: 'Adelaide', regionLabel: 'South Australia', countryCode: 'AU' });
  assert.deepEqual(second, first);
  assert.equal(permissionChecks, 1);
  assert.equal(reverseCalls, 1);
  assert.deepEqual(normalizeReverseGeocodedLocality({ city: null, district: null, subregion: null, region: 'SA', isoCountryCode: 'AU' }), undefined);
});

test('realistic Brave response leaves undated pages undated and never copies retrievedAt', async () => {
  const fixture: unknown = JSON.parse(await readFile(resolve(directory, 'fixtures/brave-web-search.json'), 'utf8'));
  const normalized = normalizeBraveWebResults(fixture, now.toISOString(), 10);
  assert.equal(normalized.rawResultCount, 3);
  assert.equal(normalized.leads.length, 2);
  assert.equal(normalized.rejectedUnsafeUrlCount, 1);
  assert.equal(normalized.leads[0]?.publishedAt, '2030-08-20T01:15:00.000Z');
  assert.equal(normalized.leads[1]?.publishedAt, undefined);
  assert.equal(normalized.leads[1]?.retrievedAt, now.toISOString());
});

test('malformed, executable, local and private URLs are rejected', () => {
  ['not a url', 'javascript:alert(1)', 'data:text/plain,no', 'file:///etc/passwd',
    'http://localhost/a', 'http://10.0.0.1/a', 'http://172.16.0.1/a',
    'http://192.168.1.1/a', 'http://[::1]/a'].forEach((url) => assert.equal(parseSafeWebResultUrl(url), undefined));
  assert.equal(parseSafeWebResultUrl('https://example.org/events')?.hostname, 'example.org');
});

test('provider 429 maps to a safe rate-limited error without raw response leakage', async () => {
  const result = await executeBraveWebSearch(request(), 'server-secret', {
    fetcher: async () => new Response('provider account detail', { status: 429 }),
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, 'PROVIDER_RATE_LIMITED');
    assert.doesNotMatch(result.message, /account detail|server-secret/);
  }
});

test('provider timeout maps safely and is not retried', async () => {
  let calls = 0;
  const timeout = Object.assign(new Error('upstream internals'), { name: 'AbortError' });
  const result = await executeBraveWebSearch(request(), 'server-secret', {
    fetcher: async () => { calls += 1; throw timeout; },
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, 'PROVIDER_TIMEOUT');
  assert.equal(calls, 1);
});

test('SearchBudget prevents extra live gateway calls', async () => {
  let calls = 0;
  const gateway: WebSearchGateway = {
    id: 'counting',
    search: async () => {
      calls += 1;
      return { status: 'FAILED', leads: [], latencyMs: 0 };
    },
  };
  const result = await orchestrateSearch('what is on tonight', context(), gateway, { depth: 'QUICK', now });
  assert.ok(calls <= result.plan.searchBudget.maxWebSearchCalls);
  assert.ok(calls <= result.plan.searchBudget.maxQueries);
});

test('web leads stay outside recommendation contracts and raw Brave results have no persistence path', async () => {
  const [gateway, engine, doScreen, aroundMe, surprise] = await Promise.all([
    readFile(resolve(directory, '../src/features/discovery/searchIntelligence/supabaseWebSearchGateway.ts'), 'utf8'),
    readFile(resolve(directory, '../src/features/recommendations/engine/index.ts'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/surpriseDiscovery.ts'), 'utf8'),
  ]);
  assert.doesNotMatch(gateway, /AsyncStorage|\.from\(|recommendation_sessions|planned_experiences|favourites/);
  assert.doesNotMatch(engine, /WebSearchLead|DISCOVERY_LEAD|SupabaseWebSearchGateway/);
  assert.doesNotMatch(doScreen, /SupabaseWebSearchGateway|discover-web/);
  assert.doesNotMatch(aroundMe, /SupabaseWebSearchGateway|discover-web/);
  assert.doesNotMatch(surprise, /SupabaseWebSearchGateway|discover-web/);
});
