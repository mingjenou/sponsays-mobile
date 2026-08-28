import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { DiscoveryContext } from '../src/features/discovery/context';
import { buildBroadNearbySearches } from '../src/features/discovery/nearbyPlaces';
import { translateToGoogleTextSearch } from '../src/features/discovery/googlePlaces';
import { resolveTemporalRequest } from '../src/features/discovery/searchIntelligence/temporalResolver';
import { mvpSourceRegistry } from '../src/features/discovery/sourceRegistry';
import { toDiscoveryBudget, toSemanticBudget } from '../src/features/platform/budget';
import {
  GLOBAL_MVP_CLASSIFIER_LANGUAGE_POLICY,
  GLOBAL_MVP_PROVIDER_LANGUAGE_POLICY,
  GLOBAL_MVP_PROVIDER_SEARCH_LANGUAGE,
  toProviderSearchLanguage,
  type SearchClassifierLanguagePolicy,
} from '../src/features/platform/languagePolicy';
import {
  createMarketCapabilityRegistry,
  type MarketCapability,
} from '../src/features/platform/marketCapability';
import { derivePlatformMarketContext } from '../src/features/platform/marketContext';
import {
  formatPlatformCurrency,
  formatPlatformDistance,
  GLOBAL_MVP_DISPLAY_LOCALE,
  normalizeCurrencyCode,
} from '../src/features/platform/presentation';
import {
  GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS,
  GLOBAL_MVP_TEMPORAL_TIME_BANDS,
  GLOBAL_MVP_WEEK_CONVENTION,
  createWeekConvention,
} from '../src/features/platform/temporalPolicy';
import { TEMPORAL_TIME_BANDS } from '../src/features/recommendations/temporalSuitability';

const directory = dirname(fileURLToPath(import.meta.url));
const root = resolve(directory, '..');
const productionSourceRoots = ['app', 'src', 'supabase/functions'] as const;
const productionSourceExtensions = new Set(['.ts', '.tsx', '.js', '.mjs']);
const excludedSourceDirectories = new Set(['.git', 'node_modules']);

const collectProductionSourceFiles = async (relativeDirectory: string): Promise<string[]> => {
  const entries = await readdir(resolve(root, relativeDirectory), { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const relativePath = `${relativeDirectory}/${entry.name}`;
    if (entry.isDirectory()) {
      return excludedSourceDirectories.has(entry.name)
        ? []
        : collectProductionSourceFiles(relativePath);
    }
    return entry.isFile() && productionSourceExtensions.has(extname(entry.name))
      ? [relativePath]
      : [];
  }));
  return files.flat();
};

const providerLanguage = (value: string) => {
  const language = toProviderSearchLanguage(value);
  assert.ok(language);
  return language;
};

const markets = [
  ['AU', 'Australia', 'South Australia', 'Adelaide', 'Australia/Adelaide'],
  ['GB', 'United Kingdom', 'England', 'London', 'Europe/London'],
  ['US', 'United States', 'New York', 'New York City', 'America/New_York'],
  ['JP', 'Japan', undefined, '東京都', 'Asia/Tokyo'],
  ['DE', 'Germany', 'Berlin', 'Berlin', 'Europe/Berlin'],
  ['BR', 'Brazil', 'São Paulo', 'São Paulo', 'America/Sao_Paulo'],
  ['MX', 'Mexico', undefined, 'Ciudad de México', 'America/Mexico_City'],
  ['SG', 'Singapore', undefined, 'Singapore', 'Asia/Singapore'],
  ['AE', 'United Arab Emirates', 'Dubai', 'دبي', 'Asia/Dubai'],
  ['IS', 'Iceland', undefined, 'Reykjavík', 'Atlantic/Reykjavik'],
] as const;

const contextFor = (market: typeof markets[number]): DiscoveryContext => ({
  locationMode: 'DESTINATION',
  searchCenter: { latitude: 1, longitude: 1, source: 'destination' },
  locationLabel: `${market[3]}, ${market[1]}`,
  placeId: `google-${market[0]}`,
  coarseLocality: {
    countryCode: market[0],
    countryLabel: market[1],
    ...(market[2] ? { regionLabel: market[2] } : {}),
    localityLabel: market[3],
  },
  timeZone: market[4],
  temporalMode: 'NOW',
  requestedDateTime: '2030-08-20T00:00:00.000Z',
  query: '',
  searchMode: 'EMPTY_SURPRISE',
  filters: null,
});

test('PlatformMarketContext derives ten portable markets without owning coordinates', () => {
  for (const market of markets) {
    const platform = derivePlatformMarketContext(contextFor(market));
    assert.equal(platform?.countryCode, market[0]);
    assert.equal(platform?.countryLabel, market[1]);
    assert.equal(platform?.regionLabel, market[2]);
    assert.equal(platform?.localityLabel, market[3]);
    assert.equal(platform?.timeZone, market[4]);
    assert.equal('latitude' in (platform ?? {}), false);
    assert.equal('longitude' in (platform ?? {}), false);
  }
});

test('display locale, user language, provider language and destination language remain separate', () => {
  const tokyo = derivePlatformMarketContext(contextFor(markets[3]), {
    displayLocale: 'en-GB',
    userLanguage: 'en',
    destinationLanguages: ['ja'],
  })!;
  assert.equal(tokyo.displayLocale, 'en-GB');
  assert.equal(tokyo.userLanguage, 'en');
  assert.deepEqual(tokyo.providerSearchLanguages, ['en']);
  assert.deepEqual(tokyo.destinationLanguages, ['ja']);
  assert.equal(GLOBAL_MVP_PROVIDER_LANGUAGE_POLICY.multilingualFanOutEnabled, false);
  assert.equal(GLOBAL_MVP_CLASSIFIER_LANGUAGE_POLICY.id, 'DETERMINISTIC_ENGLISH_MVP');
});

test('disabled multilingual fan-out cannot add provider calls through configured secondary languages', () => {
  const tokyo = derivePlatformMarketContext(contextFor(markets[3]), {
    providerLanguagePolicy: {
      id: 'FUTURE_JAPANESE_SINGLE_LANGUAGE',
      primaryLanguage: providerLanguage('ja'),
      additionalLanguages: [providerLanguage('en')],
      multilingualFanOutEnabled: false,
    },
  });
  assert.deepEqual(tokyo?.providerSearchLanguages, ['ja']);
  assert.equal(GLOBAL_MVP_PROVIDER_LANGUAGE_POLICY.multilingualFanOutEnabled, false);
});

test('Google Text Search, Nearby and destination autocomplete share the explicit English MVP seam', async () => {
  const request = {
    query: 'museum', latitude: 35.6762, longitude: 139.6503, radiusMeters: 5_000,
    maxCandidates: 10, requestedDateTime: '2030-08-20T00:00:00.000Z',
  };
  assert.equal(translateToGoogleTextSearch(request).languageCode, GLOBAL_MVP_PROVIDER_SEARCH_LANGUAGE);
  const nearby = buildBroadNearbySearches(request);
  assert.equal(nearby.length, 3);
  assert.ok(nearby.every(({ languageCode }) => languageCode === GLOBAL_MVP_PROVIDER_SEARCH_LANGUAGE));
  const destination = await readFile(resolve(root, 'supabase/functions/lookup-destination/index.ts'), 'utf8');
  assert.match(destination, /languageCode: GLOBAL_MVP_PROVIDER_SEARCH_LANGUAGE/);
  assert.doesNotMatch(destination, /languageCode:\s*['"]en['"]/);
});

test('one validated alternative provider language is representable without multilingual fan-out', () => {
  const request = {
    query: 'museum', latitude: 35.6762, longitude: 139.6503, radiusMeters: 5_000,
    maxCandidates: 10, requestedDateTime: '2030-08-20T00:00:00.000Z',
  };
  const japanese = providerLanguage('ja');
  assert.equal(translateToGoogleTextSearch(
    request,
    new Date('2030-08-20T00:00:00.000Z'),
    japanese,
  ).languageCode, 'ja');
  assert.ok(buildBroadNearbySearches(request, japanese).every(({ languageCode }) => languageCode === 'ja'));
  assert.equal(toProviderSearchLanguage('japanese'), undefined);
  assert.deepEqual(
    ['en', 'ja', 'de', 'pt', 'es'].map((language) => toProviderSearchLanguage(language)),
    ['en', 'ja', 'de', 'pt', 'es'],
  );
  const futureClassifier: SearchClassifierLanguagePolicy = {
    id: 'DETERMINISTIC_JAPANESE_FUTURE',
    intentClassifierLanguage: 'ja',
    temporalExpressionLanguage: 'ja',
    queryExpansionLanguage: 'ja',
  };
  assert.equal(futureClassifier.id, 'DETERMINISTIC_JAPANESE_FUTURE');
});

test('Nearby default call counts remain three broad and two Surprise-support calls in English', () => {
  const request = { latitude: 1, longitude: 1, maxCandidates: 20 };
  const broad = buildBroadNearbySearches(request);
  const surprise = buildBroadNearbySearches({ ...request, profile: 'surprise_support' });
  assert.equal(broad.length, 3);
  assert.equal(surprise.length, 2);
  assert.ok([...broad, ...surprise].every(({ languageCode }) => languageCode === 'en'));
});

test('unit presentation supports metric and imperial without changing canonical kilometres', () => {
  const canonicalKm = 5;
  assert.equal(formatPlatformDistance(canonicalKm, 'METRIC', 'en'), '5 km');
  assert.equal(formatPlatformDistance(canonicalKm, 'IMPERIAL', 'en'), '3.1 mi');
  assert.equal(canonicalKm, 5);
});

test('semantic budgets round-trip through existing persisted compatibility values', () => {
  const compatibility = ['free', '$', '$$', '$$$', 'flexible'] as const;
  assert.deepEqual(compatibility.map(toSemanticBudget), ['FREE', 'LOW', 'MODERATE', 'HIGH', 'FLEXIBLE']);
  assert.deepEqual(compatibility.map((budget) => toDiscoveryBudget(toSemanticBudget(budget))), compatibility);
});

test('currency formatting preserves supplied ISO codes and never fabricates missing currency', () => {
  assert.equal(normalizeCurrencyCode('brl'), 'BRL');
  assert.equal(normalizeCurrencyCode('$'), undefined);
  assert.equal(formatPlatformCurrency(20, undefined), undefined);
  assert.match(formatPlatformCurrency(20, 'JPY', 'ja-JP') ?? '', /20|２０/);
});

test('Unicode proper names remain unchanged across market and display seams', () => {
  const names = ['東京国立博物館', 'مسرح دبي', 'Café São Bento', 'Música en Vivo', 'Kunsthaus Berlin', 'Harpa Reykjavík'];
  assert.deepEqual(names.map((name) => `${name}`), names);
  assert.equal(derivePlatformMarketContext(contextFor(markets[8]))?.localityLabel, 'دبي');
  assert.equal(derivePlatformMarketContext(contextFor(markets[9]))?.localityLabel, 'Reykjavík');
});

const capabilityEntries: MarketCapability[] = [
  { provider: 'TICKETMASTER', status: 'AVAILABLE', evidenceSource: 'OBSERVED', countryCode: 'GB', regionLabel: 'England' },
  { provider: 'TICKETMASTER', status: 'LIMITED', evidenceSource: 'STATIC_MVP' },
  { provider: 'TICKETMASTER', status: 'AVAILABLE', evidenceSource: 'OBSERVED', countryCode: 'GB', regionLabel: 'England', localityLabel: 'London' },
  { provider: 'TICKETMASTER', status: 'AVAILABLE', evidenceSource: 'OBSERVED', countryCode: 'GB' },
];

test('MarketCapability resolves locality over region over country over global regardless of insertion order', () => {
  for (const entries of [capabilityEntries, [...capabilityEntries].reverse()]) {
    const registry = createMarketCapabilityRegistry(entries);
    assert.equal(registry.get({ provider: 'TICKETMASTER', countryCode: 'GB', regionLabel: 'England', localityLabel: 'London' }).localityLabel, 'London');
    assert.equal(registry.get({ provider: 'TICKETMASTER', countryCode: 'GB', regionLabel: 'England', localityLabel: 'Manchester' }).regionLabel, 'England');
    assert.equal(registry.get({ provider: 'TICKETMASTER', countryCode: 'GB', regionLabel: 'Scotland', localityLabel: 'Edinburgh' }).countryCode, 'GB');
    assert.equal(registry.get({ provider: 'TICKETMASTER', countryCode: 'US' }).status, 'LIMITED');
  }
});

test('duplicate normalized MarketCapability scopes are rejected and unknown remains safe', () => {
  assert.throws(() => createMarketCapabilityRegistry([
    { provider: 'TICKETMASTER', status: 'AVAILABLE', evidenceSource: 'OBSERVED', countryCode: 'GB', localityLabel: 'London' },
    { provider: 'TICKETMASTER', status: 'LIMITED', evidenceSource: 'STATIC_MVP', countryCode: 'gb', localityLabel: ' london ' },
  ]), /Duplicate market capability scope/);
  assert.deepEqual(createMarketCapabilityRegistry().get({ provider: 'TICKETMASTER', countryCode: 'JP' }), {
    provider: 'TICKETMASTER', countryCode: 'JP', status: 'UNKNOWN', evidenceSource: 'FUTURE_CONFIG',
  });
  assert.equal(mvpSourceRegistry.get('ticketmaster')?.id, 'ticketmaster');
  assert.equal(mvpSourceRegistry.sources.length, 4);
});

test('week, cultural time expressions and decision bands are explicit unchanged MVP defaults', () => {
  assert.deepEqual(GLOBAL_MVP_WEEK_CONVENTION.weekendDays, [6, 0]);
  assert.deepEqual(GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.tonight, { startTime: '18:00', endTime: '23:59' });
  assert.deepEqual(GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.afterDinner, { startTime: '20:00', endTime: '23:59' });
  assert.equal(TEMPORAL_TIME_BANDS, GLOBAL_MVP_TEMPORAL_TIME_BANDS);
  assert.deepEqual(TEMPORAL_TIME_BANDS.OVERNIGHT, { startMinutes: 0, endMinutes: 240 });
});

test('PlatformMarketContext accepts a validated alternative week without changing the MVP default', () => {
  const alternative = createWeekConvention('FUTURE_FRIDAY_SATURDAY', [5, 6, 6]);
  const context = derivePlatformMarketContext(contextFor(markets[8]), { weekConvention: alternative });
  assert.deepEqual(context?.weekConvention.weekendDays, [5, 6]);
  assert.deepEqual(GLOBAL_MVP_WEEK_CONVENTION.weekendDays, [6, 0]);
  assert.throws(() => createWeekConvention('INVALID', [7]), /0 through 6/);
  assert.throws(() => createWeekConvention('EMPTY', []), /At least one/);
});

test('the current Saturday and Sunday weekend resolver behavior remains identical', () => {
  const context = contextFor(markets[0]);
  const saturday = new Date('2030-08-24T02:00:00.000Z');
  const sunday = new Date('2030-08-25T02:00:00.000Z');
  assert.deepEqual(
    resolveTemporalRequest('this weekend', context, saturday).resolvedTimeWindows.map(({ dateKey }) => dateKey),
    ['2030-08-24', '2030-08-25'],
  );
  assert.deepEqual(
    resolveTemporalRequest('this weekend', context, sunday).resolvedTimeWindows.map(({ dateKey }) => dateKey),
    ['2030-08-25'],
  );
});

test('Adelaide remains an explicit demo and cannot enter live Around Me acquisition', async () => {
  const [screen, acquisition, location] = await Promise.all([
    readFile(resolve(root, 'app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(root, 'src/features/discovery/aroundMeAcquisition.ts'), 'utf8'),
    readFile(resolve(root, 'src/features/discovery/locationService.ts'), 'utf8'),
  ]);
  assert.match(screen, /if \(!authIdentity\)[\s\S]*source: 'demo'[\s\S]*Adelaide Demo/);
  assert.doesNotMatch(acquisition, /ADELAIDE_DEMO_LOCATION|Australia\/Adelaide|Adelaide/);
  assert.match(location, /ADELAIDE_DEMO_LOCATION/);
  assert.doesNotMatch(location.slice(location.indexOf('export const getDiscoveryLocation')), /ADELAIDE_DEMO_LOCATION|Adelaide/);
});

test('production source contains no personal path, personal account ID or hard-coded Supabase project reference', async () => {
  const files = (await Promise.all(
    productionSourceRoots.map(collectProductionSourceFiles),
  )).flat();
  const content = (await Promise.all(files.map((file) => readFile(resolve(root, file), 'utf8')))).join('\n');
  assert.doesNotMatch(content, /\/Users\/|mingvivana|mingjenou@|[a-z0-9]{20}\.supabase\.co/i);
  assert.doesNotMatch(content, /SUPABASE_(?:SERVICE_ROLE|SECRET)_KEY\s*=\s*['"][^'"]+/);
});

test('provider adapters and canonical candidate boundary remain independent of platform market policy', async () => {
  const [adapters, engine, candidate, around] = await Promise.all([
    readFile(resolve(root, 'src/features/discovery/providerAdapters.ts'), 'utf8'),
    readFile(resolve(root, 'src/features/recommendations/engine/index.ts'), 'utf8'),
    readFile(resolve(root, 'src/features/discovery/activityCandidate.ts'), 'utf8'),
    readFile(resolve(root, 'app/(tabs)/around-me.tsx'), 'utf8'),
  ]);
  assert.match(adapters, /MapIntelligenceProvider/);
  assert.match(adapters, /EventIntelligenceProvider/);
  assert.doesNotMatch(engine, /GooglePlace|Ticketmaster|Brave|MarketCandidate|InternationalCandidate/);
  assert.match(candidate, /ActivityCandidate/);
  assert.doesNotMatch(around, /SupabaseWebSearchGateway|destination picker|MarketCapability/);
  assert.equal(GLOBAL_MVP_DISPLAY_LOCALE, 'en-AU');
});
