import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { acquireAroundMeViewport } from '../src/features/discovery/aroundMeAcquisition';
import { retainActivityCandidates } from '../src/features/discovery/activityCandidate';
import {
  citiesForGlobalValidationMode,
  evaluateAroundMeStability,
  GLOBAL_VALIDATION_CITIES,
  GLOBAL_VALIDATION_COUNTRY_COUNT,
  runGlobalAroundMeValidation,
  runGlobalSearchValidation,
  selectGlobalValidationSuggestion,
  validateGlobalDestination,
  type GlobalLocationValidationDependencies,
  type GlobalValidationCity,
} from '../src/features/discovery/globalLocationValidation';
import { MockWebSearchGateway, type WebSearchGateway } from '../src/features/discovery/searchIntelligence/webSearchGateway';
import { resolveTemporalRequest } from '../src/features/discovery/searchIntelligence/temporalResolver';
import type { PlannedSearchQuery } from '../src/features/discovery/searchIntelligence/types';
import type { DiscoveryContext } from '../src/features/discovery/context';
import type { ResolvedDestination } from '../src/features/discovery/destinationContract';
import type { DestinationSuggestion } from '../src/features/discovery/types';
import { getZonedDateKey, resolveZonedDateTime } from '../src/features/discovery/zonedWhen';
import type { PlaceCandidate } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const now = new Date('2030-06-15T14:30:00.000Z');
const coordinates: Record<string, readonly [number, number]> = {
  adelaide: [-34.9285, 138.6007], melbourne: [-37.8136, 144.9631], london: [51.5074, -0.1278],
  'new-york': [40.7128, -74.006], toronto: [43.6532, -79.3832], auckland: [-36.8509, 174.7645],
  singapore: [1.3521, 103.8198], tokyo: [35.6762, 139.6503], berlin: [52.52, 13.405],
  'sao-paulo': [-23.5505, -46.6333], 'mexico-city': [19.4326, -99.1332],
  'cape-town': [-33.9249, 18.4241], dubai: [25.2048, 55.2708], reykjavik: [64.1466, -21.9426],
};

const destinationFor = (city: GlobalValidationCity, overrides: Partial<ResolvedDestination> = {}): ResolvedDestination => {
  const [latitude, longitude] = coordinates[city.id]!;
  return {
    mode: 'destination',
    label: `${city.city}, ${city.expectedCountryLabel}`,
    placeId: `google-${city.id}`,
    latitude,
    longitude,
    timeZone: city.expectedTimeZone,
    localityLabel: city.localityAliases[0],
    ...(city.expectedRegion ? { regionLabel: city.expectedRegion } : {}),
    countryLabel: city.expectedCountryLabel,
    countryCode: city.expectedCountryCode,
    ...overrides,
  };
};

const suggestionFor = (city: GlobalValidationCity): DestinationSuggestion => ({
  placeId: `google-${city.id}`,
  label: `${city.city}, ${city.expectedRegion ? `${city.expectedRegion}, ` : ''}${city.expectedCountryLabel}`,
  mainText: city.localityAliases[0]!,
  secondaryText: `${city.expectedRegion ? `${city.expectedRegion}, ` : ''}${city.expectedCountryLabel}`,
});

interface DependencyAudit {
  contexts: DiscoveryContext[];
  queries: PlannedSearchQuery[];
  aroundLocations: { latitude: number; longitude: number; source: string }[];
}

const makeDependencies = (audit: DependencyAudit): GlobalLocationValidationDependencies => ({
  searchDestinations: async (query) => {
    const city = GLOBAL_VALIDATION_CITIES.find((item) => item.destinationQuery === query);
    return city ? { ok: true, value: [suggestionFor(city)] } : { ok: false, code: 'SUGGEST_FAILED', message: 'failed' };
  },
  resolveDestination: async (placeId) => {
    const city = GLOBAL_VALIDATION_CITIES.find((item) => `google-${item.id}` === placeId);
    return city ? { ok: true, value: destinationFor(city) } : { ok: false, code: 'RESOLVE_FAILED', message: 'failed' };
  },
  createGateway: (context): WebSearchGateway => {
    audit.contexts.push(context);
    return new MockWebSearchGateway((query) => {
      audit.queries.push(query);
      return [
        { title: `${context.coarseLocality?.localityLabel} live music`, url: 'https://local.example/events', snippet: 'Tonight', sourceDomain: 'local.example', publishedAt: now.toISOString() },
        { title: 'Local venue programme', url: 'https://venue.example/programme', snippet: 'Live', sourceDomain: 'venue.example' },
      ];
    }, () => now);
  },
  acquireAroundMe: async ({ viewport, physicalLocation, deviceTimeZone }) => {
    audit.aroundLocations.push(physicalLocation);
    const candidates = Array.from({ length: 6 }, (_, index) => place(
      `${physicalLocation.label}-${index}`,
      `Venue ${index}`,
      viewport.latitude + index / 10_000,
      viewport.longitude + index / 10_000,
    ));
    return {
      candidates,
      canonicalCandidates: retainActivityCandidates([], candidates, now.toISOString()),
      rawCandidates: candidates,
      providerHealth: 'HEALTHY',
      timeZone: deviceTimeZone,
      semanticGrounding: 'disabled',
      diagnostics: {},
      providerMessages: [],
    };
  },
  now: () => now,
});

const place = (id: string, name: string, latitude = -34.9285, longitude = 138.6007, isOpen: boolean | undefined = true): PlaceCandidate => ({
  id,
  providerId: id,
  provider: 'google_places',
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name,
  primaryType: 'cafe',
  types: ['cafe'],
  tags: ['cafe'],
  latitude,
  longitude,
  ...(isOpen === undefined ? {} : { isOpen }),
});

test('global matrix contains all 14 required cities across 13 countries and preserves quick modes', () => {
  assert.equal(GLOBAL_VALIDATION_CITIES.length, 14);
  assert.equal(GLOBAL_VALIDATION_COUNTRY_COUNT, 13);
  assert.deepEqual(citiesForGlobalValidationMode('QUICK').map(({ id }) => id), ['adelaide', 'melbourne', 'london']);
  assert.equal(citiesForGlobalValidationMode('GLOBAL').length, 14);
  assert.deepEqual(citiesForGlobalValidationMode('LANGUAGE_COMPARISON').map(({ id }) => id), [
    'adelaide', 'melbourne', 'london', 'tokyo', 'berlin', 'sao-paulo', 'mexico-city',
  ]);
});

test('all global cities traverse destination resolution and one bounded live search without device-market leakage', async () => {
  const audit: DependencyAudit = { contexts: [], queries: [], aroundLocations: [] };
  const results = await runGlobalSearchValidation('GLOBAL', makeDependencies(audit));
  assert.equal(results.length, 14);
  assert.equal(audit.queries.length, 14);
  assert.ok(results.every((result) => result.status === 'HEALTHY' && result.callCount === 1));
  assert.ok(results.every((result) => result.countryCorrect && result.countryLabelCorrect && result.timeZoneCorrect &&
    result.localityCorrect && result.regionCorrect));
  assert.deepEqual(audit.contexts.map(({ coarseLocality }) => coarseLocality?.countryCode),
    GLOBAL_VALIDATION_CITIES.map(({ expectedCountryCode }) => expectedCountryCode));
  for (const id of ['tokyo', 'london', 'new-york', 'sao-paulo']) {
    const index = GLOBAL_VALIDATION_CITIES.findIndex((city) => city.id === id);
    assert.notEqual(audit.contexts[index]?.coarseLocality?.countryCode, 'AU');
  }
  assert.ok(audit.queries.every(({ freshnessRequirement }) => freshnessRequirement === 'LIVE'));
});

test('quick and optional multilingual comparisons are explicit two-freshness diagnostics', async () => {
  const quickAudit: DependencyAudit = { contexts: [], queries: [], aroundLocations: [] };
  const quick = await runGlobalSearchValidation('QUICK', makeDependencies(quickAudit));
  assert.equal(quick.length, 6);
  assert.deepEqual(new Set(quick.map(({ freshnessFilter }) => freshnessFilter)), new Set(['pd', 'pw']));
  const languageAudit: DependencyAudit = { contexts: [], queries: [], aroundLocations: [] };
  const language = await runGlobalSearchValidation('LANGUAGE_COMPARISON', makeDependencies(languageAudit));
  assert.equal(language.length, 14);
  assert.equal(languageAudit.queries.length, 14);
});

test('ambiguous suggestions prefer structured requested-country identity and resolved metadata stays authoritative', () => {
  const london = GLOBAL_VALIDATION_CITIES.find(({ id }) => id === 'london')!;
  const selectedLondon = selectGlobalValidationSuggestion([
    { placeId: 'ca', label: 'London, Ontario, Canada', mainText: 'London', secondaryText: 'Ontario, Canada' },
    { placeId: 'gb', label: 'London, England, United Kingdom', mainText: 'London', secondaryText: 'England, United Kingdom' },
  ], london);
  assert.equal(selectedLondon?.placeId, 'gb');
  const melbourne = GLOBAL_VALIDATION_CITIES.find(({ id }) => id === 'melbourne')!;
  assert.equal(selectGlobalValidationSuggestion([
    { placeId: 'us', label: 'Melbourne, Florida, United States', mainText: 'Melbourne' },
    suggestionFor(melbourne),
  ], melbourne)?.placeId, 'google-melbourne');
  const cambridgeEngland: GlobalValidationCity = {
    id: 'cambridge', city: 'Cambridge', destinationQuery: 'Cambridge, England, United Kingdom',
    expectedCountryCode: 'GB', expectedCountryLabel: 'United Kingdom', expectedTimeZone: 'Europe/London',
    localityAliases: ['Cambridge'], expectedRegion: 'England', density: 'MEDIUM', reasons: ['ambiguity'],
  };
  assert.equal(selectGlobalValidationSuggestion([
    { placeId: 'ma', label: 'Cambridge, Massachusetts, United States', mainText: 'Cambridge' },
    { placeId: 'england', label: 'Cambridge, England, United Kingdom', mainText: 'Cambridge' },
  ], cambridgeEngland)?.placeId, 'england');
  assert.equal(validateGlobalDestination(destinationFor(london, { countryCode: 'CA', countryLabel: 'Canada' }), london).countryCorrect, false);
});

test('a wrong-country resolved destination is a hard market mismatch and never reaches web search', async () => {
  const audit: DependencyAudit = { contexts: [], queries: [], aroundLocations: [] };
  const base = makeDependencies(audit);
  const results = await runGlobalSearchValidation('GLOBAL', {
    ...base,
    resolveDestination: async (placeId) => {
      const city = GLOBAL_VALIDATION_CITIES.find((item) => `google-${item.id}` === placeId)!;
      return { ok: true, value: city.id === 'tokyo'
        ? destinationFor(city, { countryCode: 'AU', countryLabel: 'Australia' })
        : destinationFor(city) };
    },
  });
  assert.equal(results.find(({ cityId }) => cityId === 'tokyo')?.status, 'MARKET_MISMATCH');
  assert.equal(audit.queries.length, 13);
});

test('timezone expressions and date boundaries use every destination IANA timezone', () => {
  const instant = new Date('2029-12-31T14:30:00.000Z');
  for (const city of GLOBAL_VALIDATION_CITIES) {
    const destination = destinationFor(city);
    const context: DiscoveryContext = {
      locationMode: 'DESTINATION', searchCenter: { latitude: destination.latitude, longitude: destination.longitude, source: 'destination' },
      locationLabel: destination.label, placeId: destination.placeId, timeZone: destination.timeZone,
      temporalMode: 'NOW', requestedDateTime: instant.toISOString(), query: 'live music tonight', searchMode: 'TYPED_INTENT', filters: null,
    };
    for (const expression of ['tonight', 'tomorrow', 'this evening']) {
      const temporal = resolveTemporalRequest(expression, context, instant);
      assert.ok(temporal.resolvedTimeWindows.every((window) => window.timeZone === city.expectedTimeZone));
    }
  }
  assert.notEqual(getZonedDateKey(instant, 'Australia/Adelaide'), getZonedDateKey(instant, 'Europe/London'));
});

test('IANA rules supply DST differences without manual offset tables', () => {
  const zones = ['Europe/London', 'America/New_York', 'Australia/Adelaide'] as const;
  for (const zone of zones) {
    const january = Date.parse(resolveZonedDateTime('2030-01-15', '12:00', zone));
    const july = Date.parse(resolveZonedDateTime('2030-07-15', '12:00', zone));
    const januaryUtcHour = new Date(january).getUTCHours();
    const julyUtcHour = new Date(july).getUTCHours();
    assert.notEqual(januaryUtcHour, julyUtcHour);
  }
  for (const zone of ['Asia/Tokyo', 'Asia/Singapore']) {
    assert.equal(
      new Date(resolveZonedDateTime('2030-01-15', '12:00', zone)).getUTCHours(),
      new Date(resolveZonedDateTime('2030-07-15', '12:00', zone)).getUTCHours(),
    );
  }
});

test('Around Me global harness injects resolved coordinates only as dev device locations', async () => {
  const audit: DependencyAudit = { contexts: [], queries: [], aroundLocations: [] };
  const results = await runGlobalAroundMeValidation(makeDependencies(audit));
  assert.equal(results.length, 14);
  assert.equal(audit.aroundLocations.length, 14);
  assert.ok(audit.aroundLocations.every(({ source }) => source === 'device'));
  assert.ok(results.every(({ locationAuthority, acquisitionCount, status }) => locationAuthority === 'device' && acquisitionCount === 1 && status === 'HEALTHY'));
  assert.deepEqual(audit.aroundLocations.map(({ latitude, longitude }) => [latitude, longitude]), Object.values(coordinates));
});

test('30 sequential international pin selections preserve the same candidate universe and selected pin', () => {
  const names = ['東京国立博物館', 'Kunsthaus Berlin', 'Café São Bento', 'Música en Vivo', 'مسرح دبي', 'Harpa Reykjavík'];
  const candidates = Array.from({ length: 40 }, (_, index) => place(`global-${index}`, `${names[index % names.length]} ${index}`, 35.67 + index / 100_000, 139.65));
  const result = evaluateAroundMeStability(candidates, { latitude: 35.6762, longitude: 139.6503, latitudeDelta: 0.08, longitudeDelta: 0.08 }, 30);
  assert.equal(result.sequentialSelectionsTested, 30);
  assert.equal(result.candidateArrayStable, true);
  assert.equal(result.selectedCandidateVisible, true);
  assert.equal(result.panRetainsCandidates, true);
  assert.equal(result.materialPanShowsRefresh, true);
  assert.equal(result.uniqueProviderIdentityCount, 40);
  const sparse = evaluateAroundMeStability([], { latitude: 64.1466, longitude: -21.9426, latitudeDelta: 0.08, longitudeDelta: 0.08 });
  assert.equal(sparse.candidateCount, 0);
  assert.equal(sparse.candidateArrayStable, true);
  assert.equal(sparse.selectedCandidateVisible, true);
});

test('shared production Around Me acquisition deduplicates and hides closed or unknown current places', async () => {
  const contexts: DiscoveryContext[] = [];
  const open = place('open', 'Open Café', 51.5074, -0.1278);
  const unknown = { ...place('unknown', 'Unknown Café', 51.5076, -0.1276), isOpen: undefined };
  const acquisition = await acquireAroundMeViewport({
    viewport: { latitude: 51.5074, longitude: -0.1278, latitudeDelta: 0.08, longitudeDelta: 0.08 },
    physicalLocation: { latitude: 51.5074, longitude: -0.1278, source: 'device', label: 'Current location' },
    deviceTimeZone: 'Australia/Adelaide',
    requestedAt: now,
  }, {
    resolveTimeZone: async () => 'Europe/London',
    mapProvider: {
      provider: 'google_maps', semantic: { status: 'disabled', discover: async () => ({ candidates: [], health: 'UNAVAILABLE', semanticGrounding: 'disabled' }) },
      discoverStructured: async (context) => {
        contexts.push(context);
        return { candidates: [open, { ...open }, place('closed', 'Closed Café', 51.5075, -0.1277, false), unknown], health: 'HEALTHY', semanticGrounding: 'disabled' };
      },
    },
    eventProvider: { provider: 'ticketmaster', discover: async (context) => { contexts.push(context); return { candidates: [], health: 'HEALTHY' }; } },
  });
  assert.deepEqual(acquisition.candidates.map(({ providerId }) => providerId), ['open']);
  assert.equal(acquisition.decisionInstantIso, now.toISOString());
  assert.equal(acquisition.discoveryContext?.requestedDateTime, now.toISOString());
  assert.equal(acquisition.canonicalCandidates.length, acquisition.rawCandidates.length);
  assert.ok(acquisition.canonicalCandidates.every(({ freshness }) => freshness.retrievedAt === now.toISOString()));
  assert.equal(acquisition.timeZone, 'Europe/London');
  assert.ok(contexts.every(({ locationMode, searchCenter, timeZone, requestedDateTime }) =>
    locationMode === 'MAP_VIEWPORT' && searchCenter.source === 'map_viewport' &&
    timeZone === 'Europe/London' && requestedDateTime === now.toISOString()));
});

test('optional regions and Unicode names remain valid while privacy and product modes stay separated', async () => {
  const singapore = GLOBAL_VALIDATION_CITIES.find(({ id }) => id === 'singapore')!;
  const validated = validateGlobalDestination(destinationFor(singapore, { regionLabel: undefined }), singapore);
  assert.equal(validated.regionPresent, false);
  assert.equal(validated.regionCorrect, true);
  assert.equal(validated.countryLabelCorrect, true);
  assert.equal(validated.countryCorrect, true);
  assert.equal(validated.coordinatesValid, true);
  const [aroundScreen, acquisition, harness, meScreen, gatewaySource] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/aroundMeAcquisition.ts'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/globalLocationValidation.ts'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/searchIntelligence/supabaseWebSearchGateway.ts'), 'utf8'),
  ]);
  assert.doesNotMatch(`${aroundScreen}\n${acquisition}`, /SupabaseWebSearchGateway|Brave|SearchPlanner|webEvidenceVerification/);
  assert.doesNotMatch(aroundScreen, /city picker|destination field|Where filter/i);
  assert.doesNotMatch(harness, /Australia\/Adelaide.*fallback|adelaide_fallback/i);
  assert.doesNotMatch(harness, /persist|AsyncStorage|insert\(|upsert\(/);
  assert.match(meScreen, /if \(!user\) return null/);
  assert.doesNotMatch(meScreen, /Quick Global Check|Run Full Global Validation|Around Me Global Check/);
  assert.match(harness, /runGlobalSearchValidation/);
  assert.match(harness, /runGlobalAroundMeValidation/);
  const requestBody = gatewaySource.slice(gatewaySource.indexOf('const webRequestBody'), gatewaySource.indexOf('const safeInspectionStatus'));
  assert.doesNotMatch(requestBody, /latitude|longitude/);
  assert.match(aroundScreen, /numberOfLines=\{1\} style=\{styles\.previewName\}/);
});
