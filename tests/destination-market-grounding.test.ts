import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { createDoDiscoveryContext, type DiscoveryContext } from '../src/features/discovery/context';
import { resolveDiscoverySearchContext } from '../src/features/discovery/destination';
import { parseResolvedDestination, type ResolvedDestination } from '../src/features/discovery/destinationContract';
import {
  createResolvedSearchRequest,
  createSearchPlan,
  SupabaseWebSearchGateway,
} from '../src/features/discovery/searchIntelligence';
import type { DiscoveryFilters } from '../src/features/discovery/types';
import {
  buildBraveSearchUrl,
  validateBraveWebSearchRequest,
  type BraveWebSearchRequest,
} from '../supabase/functions/_shared/braveWebSearch';
import {
  createResolvedDestinationResponse,
  extractDestinationCoarseMetadata,
  type GoogleAddressComponent,
} from '../supabase/functions/lookup-destination/contract';

const directory = dirname(fileURLToPath(import.meta.url));
const now = new Date('2030-08-20T02:30:00.000Z');

interface DestinationFixture {
  readonly id: string;
  readonly displayName: { readonly text: string; readonly languageCode: string };
  readonly formattedAddress: string;
  readonly location: { readonly latitude: number; readonly longitude: number };
  readonly timeZone: string;
  readonly addressComponents: readonly GoogleAddressComponent[];
}

interface ProductionPathResult {
  readonly destination: ResolvedDestination;
  readonly context: DiscoveryContext;
  readonly body: Readonly<Record<string, unknown>>;
  readonly braveRequest: BraveWebSearchRequest;
  readonly gatewayDiagnosticsMarketUnavailable: boolean | undefined;
  readonly currentLocalityResolverCalls: number;
}

const fixtures = async (): Promise<Record<string, DestinationFixture>> =>
  JSON.parse(await readFile(resolve(directory, 'fixtures/google-destination-place-details.json'), 'utf8')) as Record<string, DestinationFixture>;

const executeProductionPath = async (fixture: DestinationFixture): Promise<ProductionPathResult> => {
  const response = createResolvedDestinationResponse({
    label: fixture.formattedAddress,
    latitude: fixture.location.latitude,
    longitude: fixture.location.longitude,
    placeId: fixture.id,
    timeZone: fixture.timeZone,
    ...extractDestinationCoarseMetadata(fixture),
  });
  const parsed = parseResolvedDestination(response);
  if (!parsed.ok) assert.fail(`fixture failed destination parsing: ${parsed.code}`);
  const destination = parsed.value;
  let currentLocationCalls = 0;
  const searchContext = await resolveDiscoverySearchContext(destination, {
    getCurrentLocation: async () => {
      currentLocationCalls += 1;
      return { latitude: -34.9285, longitude: 138.6007, source: 'device', label: 'Current location' };
    },
    resolveCurrentTimeZone: async () => 'Australia/Adelaide',
  });
  assert.ok(searchContext);
  const filters: DiscoveryFilters = {
    location: destination,
    timeMode: 'NOW',
    requestedLocalDate: '2030-08-20',
    requestedLocalTime: '12:00',
    requestedDateTime: now.toISOString(),
    availability: 'flexible',
    budget: 'flexible',
    partySize: 'two',
    age: 'any',
  };
  const discoveryContext = createDoDiscoveryContext(searchContext, 'live music tonight', filters);
  assert.ok(discoveryContext);
  const plan = createSearchPlan(createResolvedSearchRequest('live music tonight', discoveryContext, 'QUICK', now));
  let body: Readonly<Record<string, unknown>> | undefined;
  let currentLocalityResolverCalls = 0;
  const gateway = new SupabaseWebSearchGateway({
    context: discoveryContext,
    resolveCurrentLocality: async () => {
      currentLocalityResolverCalls += 1;
      return { localityLabel: 'Adelaide', regionLabel: 'South Australia', countryLabel: 'Australia', countryCode: 'AU' };
    },
    invoke: async (_name, options) => {
      body = options.body;
      return { data: { leads: [], health: 'HEALTHY', diagnostics: { freshnessFilter: 'pd' } }, error: null };
    },
  });
  const gatewayResult = await gateway.search(plan.plannedQueries[0]!);
  assert.equal(gatewayResult.status, 'SUCCESS');
  assert.ok(body);
  const validated = validateBraveWebSearchRequest(body);
  if (!validated.ok) assert.fail(`gateway produced invalid Edge request: ${validated.code}`);
  assert.equal(currentLocationCalls, 0);
  return {
    destination,
    context: discoveryContext,
    body,
    braveRequest: validated.value,
    gatewayDiagnosticsMarketUnavailable: gatewayResult.diagnostics?.marketCountryUnavailable,
    currentLocalityResolverCalls,
  };
};

test('real Melbourne, Adelaide, and London Google details ground the final Brave country market', async () => {
  const all = await fixtures();
  const expected = { melbourne: 'AU', adelaide: 'AU', london: 'GB' } as const;
  const expectedLabels = {
    melbourne: { locality: 'Melbourne', region: 'Victoria', country: 'Australia' },
    adelaide: { locality: 'Adelaide', region: 'South Australia', country: 'Australia' },
    london: { locality: 'London', region: 'England', country: 'United Kingdom' },
  } as const;
  for (const [name, country] of Object.entries(expected)) {
    const fixture = all[name];
    assert.ok(fixture);
    const result = await executeProductionPath(fixture);
    assert.equal(result.destination.countryCode, country);
    assert.equal(result.destination.localityLabel, expectedLabels[name as keyof typeof expectedLabels].locality);
    assert.equal(result.destination.regionLabel, expectedLabels[name as keyof typeof expectedLabels].region);
    assert.equal(result.destination.countryLabel, expectedLabels[name as keyof typeof expectedLabels].country);
    assert.equal(result.context.coarseLocality?.countryCode, country);
    assert.equal(new URL(buildBraveSearchUrl(result.braveRequest)).searchParams.get('country'), country);
  }
});

test('destination market never comes from the current device locality', async () => {
  const london = (await fixtures()).london;
  assert.ok(london);
  const result = await executeProductionPath(london);
  assert.equal(result.currentLocalityResolverCalls, 0);
  assert.equal(result.destination.countryCode, 'GB');
  assert.equal(result.braveRequest.countryCode, 'GB');
  assert.notEqual(result.braveRequest.countryCode, 'AU');
});

test('missing country component keeps destination resolution and global query grounding safe', async () => {
  const fixture = (await fixtures()).melbourneWithoutCountry;
  assert.ok(fixture);
  const result = await executeProductionPath(fixture);
  assert.equal(result.destination.countryCode, undefined);
  assert.equal(result.destination.countryLabel, undefined);
  assert.equal(result.gatewayDiagnosticsMarketUnavailable, true);
  const braveUrl = new URL(buildBraveSearchUrl(result.braveRequest));
  assert.equal(braveUrl.searchParams.has('country'), false);
  assert.match(braveUrl.searchParams.get('q') ?? '', /Melbourne, Victoria, Australia/i);
});

test('destination client parser validates optional metadata without rejecting the core destination', async () => {
  const melbourne = (await fixtures()).melbourne;
  assert.ok(melbourne);
  const base = createResolvedDestinationResponse({
    label: melbourne.formattedAddress,
    latitude: melbourne.location.latitude,
    longitude: melbourne.location.longitude,
    placeId: melbourne.id,
    timeZone: melbourne.timeZone,
  });
  const normalized = parseResolvedDestination({
    destination: { ...base.destination, countryCode: 'au', localityLabel: ' Melbourne ' },
  });
  assert.equal(normalized.ok, true);
  if (normalized.ok) {
    assert.equal(normalized.value.countryCode, 'AU');
    assert.equal(normalized.value.localityLabel, 'Melbourne');
  }
  const malformed = parseResolvedDestination({
    destination: { ...base.destination, countryCode: 'Australia', countryLabel: 123 },
  });
  assert.equal(malformed.ok, true);
  if (malformed.ok) {
    assert.equal(malformed.value.countryCode, undefined);
    assert.equal(malformed.value.countryLabel, undefined);
  }
});

test('lookup-destination adds addressComponents to the existing details call only', async () => {
  const edge = await readFile(resolve(directory, '../supabase/functions/lookup-destination/index.ts'), 'utf8');
  assert.match(edge, /X-Goog-FieldMask': 'id,displayName,formattedAddress,location,addressComponents'/);
  assert.equal((edge.match(/places\.googleapis\.com\/v1\/places\/\$\{/g) ?? []).length, 1);
  assert.match(edge, /extractDestinationCoarseMetadata\(place\)/);
});

test('privacy and stable recommendation paths remain isolated', async () => {
  const all = await fixtures();
  const melbourne = all.melbourne;
  assert.ok(melbourne);
  const result = await executeProductionPath(melbourne);
  assert.equal('latitude' in result.body, false);
  assert.equal('longitude' in result.body, false);
  assert.equal(JSON.stringify(result.body).includes(String(melbourne.location.latitude)), false);
  const [doScreen, aroundMe, surprise] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/surpriseDiscovery.ts'), 'utf8'),
  ]);
  assert.doesNotMatch(doScreen, /SupabaseWebSearchGateway|discover-web/);
  assert.doesNotMatch(aroundMe, /SupabaseWebSearchGateway|discover-web/);
  assert.doesNotMatch(surprise, /SupabaseWebSearchGateway|discover-web/);
});
