import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import type { DiscoveryContext } from '../src/features/discovery/context';
import type { ResolvedDestination } from '../src/features/discovery/destinationContract';
import type { DestinationSuggestion } from '../src/features/discovery/types';
import {
  LIVE_WEB_SEARCH_SMOKE_CITIES,
  MAX_LIVE_WEB_SMOKE_CALLS,
  runLiveWebSearchSmoke,
  selectSmokeDestinationSuggestion,
  type LiveWebSearchSmokeDependencies,
} from '../src/features/discovery/searchIntelligence/liveWebSearchSmoke';
import type { WebSearchGateway } from '../src/features/discovery/searchIntelligence/webSearchGateway';

const directory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(directory, '..');
const now = new Date('2030-08-20T02:30:00.000Z');

const destinationByCity: Readonly<Record<string, ResolvedDestination>> = {
  Adelaide: {
    mode: 'destination', label: 'Adelaide, South Australia, Australia', placeId: 'adelaide-au',
    latitude: -34.9285, longitude: 138.6007, timeZone: 'Australia/Adelaide',
    localityLabel: 'Adelaide', regionLabel: 'South Australia', countryLabel: 'Australia', countryCode: 'AU',
  },
  Melbourne: {
    mode: 'destination', label: 'Melbourne, Victoria, Australia', placeId: 'melbourne-au',
    latitude: -37.8136, longitude: 144.9631, timeZone: 'Australia/Melbourne',
    localityLabel: 'Melbourne', regionLabel: 'Victoria', countryLabel: 'Australia', countryCode: 'AU',
  },
  London: {
    mode: 'destination', label: 'London, England, United Kingdom', placeId: 'london-gb',
    latitude: 51.5072, longitude: -0.1276, timeZone: 'Europe/London',
    localityLabel: 'London', regionLabel: 'England', countryLabel: 'United Kingdom', countryCode: 'GB',
  },
};

const createDependencies = ({
  destinations = destinationByCity,
  onSearch,
  onResolve,
  onGatewaySearch,
}: {
  destinations?: Readonly<Record<string, ResolvedDestination>>;
  onSearch?: (city: string) => void;
  onResolve?: (placeId: string) => void;
  onGatewaySearch?: (context: DiscoveryContext, query: Parameters<WebSearchGateway['search']>[0]) => void;
} = {}): LiveWebSearchSmokeDependencies => ({
  searchDestinations: async (city) => {
    onSearch?.(city);
    const destination = destinations[city];
    return destination
      ? { ok: true, value: [
          { placeId: `wrong-${city}`, label: `${city} Heights`, mainText: `${city} Heights` },
          { placeId: destination.placeId, label: destination.label, mainText: city },
        ] }
      : { ok: false, code: 'SUGGEST_FAILED', message: 'safe failure' };
  },
  resolveDestination: async (placeId) => {
    onResolve?.(placeId);
    const destination = Object.values(destinations).find((item) => item.placeId === placeId);
    return destination
      ? { ok: true, value: destination }
      : { ok: false, code: 'RESOLVE_FAILED', message: 'safe failure' };
  },
  createGateway: (context) => ({
    id: 'smoke-test-gateway',
    search: async (query) => {
      onGatewaySearch?.(context, query);
      return {
        status: 'SUCCESS',
        providerHealth: 'HEALTHY',
        latencyMs: 42,
        diagnostics: {
          provider: 'brave-search', queryId: query.id, resultCount: 6, status: 'HEALTHY', latencyMs: 42,
          freshnessFilter: query.freshnessRequirement === 'LIVE' ? 'pd' : 'pw',
          countryCodePresent: Boolean(context.coarseLocality?.countryCode),
          marketCountryUnavailable: !context.coarseLocality?.countryCode,
          geographyStrategy: query.geographyStrategy,
          recoveryStage: query.recoveryStage,
        },
        leads: Array.from({ length: 6 }, (_, index) => ({
          kind: 'DISCOVERY_LEAD' as const,
          title: `Live result ${index + 1}`,
          url: `https://events.example/result-${index + 1}`,
          snippet: 'Provider evidence only.',
          sourceDomain: 'events.example',
          retrievedAt: now.toISOString(),
          ...(index === 0 ? { publishedAt: '2030-08-20T01:00:00.000Z' } : {}),
        })),
      };
    },
  }),
  now: () => now,
});

test('smoke harness defines exactly Adelaide, Melbourne and London with a six-call ceiling', () => {
  assert.deepEqual(LIVE_WEB_SEARCH_SMOKE_CITIES.map(({ city }) => city), ['Adelaide', 'Melbourne', 'London']);
  assert.equal(LIVE_WEB_SEARCH_SMOKE_CITIES.length, 3);
  assert.equal(MAX_LIVE_WEB_SMOKE_CALLS, 6);
});

test('closest city suggestion is selected instead of a loosely matching destination', () => {
  const suggestions: DestinationSuggestion[] = [
    { placeId: 'hills', label: 'Adelaide Hills', mainText: 'Adelaide Hills' },
    { placeId: 'city', label: 'Adelaide SA, Australia', mainText: 'Adelaide' },
  ];
  assert.equal(selectSmokeDestinationSuggestion(suggestions, 'Adelaide')?.placeId, 'city');
});

test('real pipeline seams resolve all destinations then issue one LIVE and one RECENT call per city', async () => {
  const searched: string[] = [];
  const resolved: string[] = [];
  const calls: { context: DiscoveryContext; freshness: string; query: string; recovery: string }[] = [];
  const results = await runLiveWebSearchSmoke(createDependencies({
    onSearch: (city) => searched.push(city),
    onResolve: (placeId) => resolved.push(placeId),
    onGatewaySearch: (context, query) => calls.push({
      context, freshness: query.freshnessRequirement, query: query.query, recovery: query.recoveryStage,
    }),
  }));

  assert.deepEqual(searched, ['Adelaide', 'Melbourne', 'London']);
  assert.deepEqual(resolved, ['adelaide-au', 'melbourne-au', 'london-gb']);
  assert.equal(calls.length, 6);
  assert.deepEqual(calls.map(({ freshness }) => freshness), ['LIVE', 'RECENT', 'LIVE', 'RECENT', 'LIVE', 'RECENT']);
  assert.ok(calls.every(({ recovery }) => recovery === 'PRIMARY'));
  assert.ok(calls.every(({ query }) => /live music/i.test(query)));
  assert.deepEqual(results.map(({ countryCode }) => countryCode), ['AU', 'AU', 'AU', 'AU', 'GB', 'GB']);
  assert.deepEqual(results.map(({ timeZone }) => timeZone), [
    'Australia/Adelaide', 'Australia/Adelaide', 'Australia/Melbourne',
    'Australia/Melbourne', 'Europe/London', 'Europe/London',
  ]);
  assert.deepEqual(results.map(({ braveFreshnessFilter }) => braveFreshnessFilter), ['pd', 'pw', 'pd', 'pw', 'pd', 'pw']);
  assert.ok(results.every(({ leads }) => leads.length === 5));
});

test('resolved destination metadata remains authoritative and expected country constants are not injected', async () => {
  const alternate = Object.fromEntries(Object.entries(destinationByCity).map(([city, destination]) => [city, {
    ...destination,
    countryLabel: 'New Zealand',
    countryCode: 'NZ',
  }])) as Readonly<Record<string, ResolvedDestination>>;
  const contextCountries: (string | undefined)[] = [];
  const results = await runLiveWebSearchSmoke(createDependencies({
    destinations: alternate,
    onGatewaySearch: (context) => contextCountries.push(context.coarseLocality?.countryCode),
  }));
  assert.ok(results.every(({ countryCode }) => countryCode === 'NZ'));
  assert.ok(contextCountries.every((countryCode) => countryCode === 'NZ'));
  assert.deepEqual(results.filter((_, index) => index % 2 === 0).map(({ expectedCountryCode }) => expectedCountryCode), ['AU', 'AU', 'GB']);
});

test('destination failures are safe, visible and do not invoke the provider', async () => {
  let providerCalls = 0;
  const dependencies = createDependencies({ onGatewaySearch: () => { providerCalls += 1; } });
  const results = await runLiveWebSearchSmoke({
    ...dependencies,
    searchDestinations: async () => ({
      ok: false,
      code: 'PROVIDER_NOT_CONFIGURED',
      message: 'must not escape',
    }),
  });
  assert.equal(providerCalls, 0);
  assert.equal(results.length, 3);
  assert.ok(results.every(({ errorCode }) => errorCode === 'PROVIDER_NOT_CONFIGURED'));
  assert.equal(JSON.stringify(results).includes('must not escape'), false);
});

test('Me smoke UI is development-only, authenticated-only and transient', async () => {
  const source = await readFile(resolve(repositoryRoot, 'app/(tabs)/me.tsx'), 'utf8');
  assert.match(source, /if \(!user\) return null/);
  assert.match(source, /\{__DEV__ \? \(/);
  assert.match(source, /Run Web Search Smoke Test/);
  assert.match(source, /useState<readonly LiveWebSearchSmokeResult\[]>\(\[\]\)/);
  assert.match(source, /setSmokeResults\(\[\]\)/);
  assert.doesNotMatch(source, /AsyncStorage|recommendation_sessions|planned_experiences|analytics\./);
});

test('smoke diagnostics expose only the explicitly safe lead projection and no persistence or secret access', async () => {
  const source = await readFile(resolve(repositoryRoot, 'src/features/discovery/searchIntelligence/liveWebSearchSmoke.ts'), 'utf8');
  assert.match(source, /searchDestinations\(definition\.city\)/);
  assert.match(source, /resolveDestination\(suggestion\.placeId\)/);
  assert.match(source, /createResolvedSearchRequest\('live music tonight'/);
  assert.match(source, /createSearchPlan\(request\)/);
  assert.match(source, /new SupabaseWebSearchGateway/);
  assert.match(source, /sourceVerificationStatus/);
  assert.match(source, /canonicalVerificationStatus/);
  assert.doesNotMatch(source, /BRAVE_SEARCH_API_KEY|SUPABASE_JWT|X-Subscription-Token|rawResponse|responseHeaders/);
  assert.doesNotMatch(source, /AsyncStorage|\.from\(|insert\(|upsert\(|analytics\.|console\./);

  const results = await runLiveWebSearchSmoke(createDependencies());
  assert.deepEqual(Object.keys(results[0]!.leads[0]!).sort(), ['publishedAt', 'sourceDomain', 'title']);
  assert.equal('url' in results[0]!.leads[0]!, false);
  assert.equal('snippet' in results[0]!.leads[0]!, false);
  assert.equal('retrievedAt' in results[0]!.leads[0]!, false);
});

test('gateway keeps the smoke request at eight results with no coordinates or pagination', async () => {
  const source = await readFile(
    resolve(repositoryRoot, 'src/features/discovery/searchIntelligence/supabaseWebSearchGateway.ts'),
    'utf8',
  );
  const bodySource = source.slice(
    source.indexOf('const webRequestBody'),
    source.indexOf('const safeInspectionStatus'),
  );
  assert.match(bodySource, /maxResults: 8/);
  assert.doesNotMatch(bodySource, /latitude|longitude|offset|page|cursor/);
});

test('production discovery and recommendation engine remain isolated from the smoke harness and web leads', async () => {
  const [doSource, aroundSource, recommendationFiles] = await Promise.all([
    readFile(resolve(repositoryRoot, 'app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(repositoryRoot, 'app/(tabs)/around-me.tsx'), 'utf8'),
    readdir(resolve(repositoryRoot, 'src/features/recommendations/engine')),
  ]);
  assert.doesNotMatch(doSource, /liveWebSearchSmoke/);
  assert.doesNotMatch(aroundSource, /liveWebSearchSmoke/);
  const engineSource = (await Promise.all(recommendationFiles
    .filter((file) => file.endsWith('.ts'))
    .map((file) => readFile(resolve(repositoryRoot, 'src/features/recommendations/engine', file), 'utf8'))))
    .join('\n');
  assert.doesNotMatch(engineSource, /WebSearchLead|liveWebSearchSmoke/);
});
