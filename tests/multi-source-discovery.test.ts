import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  isRecommendationEligible,
  normalizeDiscoveryCandidate,
  type ActivityCandidate,
  type ActivitySourceEvidence,
  type ConfidenceField,
} from '../src/features/discovery/activityCandidate';
import { createEntityResolution } from '../src/features/discovery/entityResolution';
import { localFinalRecommendationValidator } from '../src/features/discovery/finalValidation';
import {
  GooglePlacesProvider,
  TicketmasterProvider,
  searchDiscoveryProviders,
  type DiscoveryProvider,
  type DiscoveryProviderSearchOptions,
} from '../src/features/discovery/providerAdapters';
import { createSourceRegistry, type SourceAuthority, type SourceDefinition } from '../src/features/discovery/sourceRegistry';
import { schemaOrgEventParser } from '../src/features/discovery/structuredEvent';
import { fieldAuthorityVerificationEngine } from '../src/features/discovery/verification';
import type { DiscoveryContext } from '../src/features/discovery/context';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const retrievedAt = '2030-08-20T00:00:00.000Z';
const context: DiscoveryContext = {
  locationMode: 'DESTINATION',
  searchMode: 'EMPTY_SURPRISE',
  searchCenter: { latitude: 51.5074, longitude: -0.1278, source: 'destination' },
  locationLabel: 'London, UK',
  placeId: 'london',
  timeZone: 'Europe/London',
  temporalMode: 'NOW',
  requestedDateTime: '2030-08-29T18:00:00.000Z',
  query: '',
  filters: null,
};
const options: DiscoveryProviderSearchOptions = {
  placeStrategy: 'broad_nearby',
  radiusMeters: 15_000,
  maxCandidates: 20,
  availabilityMinutes: 180,
  nowWindowMinutes: 180,
};

const evidence = (
  sourceId: string,
  authority: SourceAuthority,
  fieldsSupported: readonly ConfidenceField[] = ['venue', 'location'],
): ActivitySourceEvidence => ({
  sourceId,
  sourceType: authority === 'TOURISM' ? 'TOURISM' : authority === 'GOOGLE' ? 'PLACES' : 'STRUCTURED_EVENTS',
  sourceName: sourceId,
  authority,
  url: `https://${sourceId}.example/item`,
  retrievedAt,
  confidence: authority === 'BLOG' ? 0.55 : 0.95,
  fieldsSupported,
});

const activity = (input: Partial<ActivityCandidate> & Pick<ActivityCandidate, 'title'>): ActivityCandidate => {
  const source = input.provenance?.[0] ?? evidence('google-places', 'GOOGLE');
  return {
    kind: 'PLACE',
    subcategories: [],
    tags: [],
    provenance: [source],
    fieldConfidence: {},
    freshness: { retrievedAt },
    scarcity: 'PERMANENT',
    verificationStatus: 'VERIFIED',
    eligibilityStatus: 'RECOMMENDATION_ELIGIBLE',
    legalUsageStatus: 'APPROVED',
    ...input,
  };
};

const place: PlaceCandidate = {
  id: 'google:london-eye', provider: 'google_places', providerId: 'london-eye', source: 'google_places_text_search',
  name: 'London Eye', latitude: 51.5033, longitude: -0.1195, address: 'Riverside Building, London', tags: ['attraction'],
};
const event: EventCandidate = {
  kind: 'EVENT', id: 'ticketmaster:london-eye', provider: 'ticketmaster', providerId: 'london-eye-experience',
  source: 'ticketmaster_discovery', name: 'London Eye Experience', venueName: 'London Eye',
  latitude: 51.50331, longitude: -0.11951, address: 'Riverside Building, London', tags: ['event'],
  startsAt: '2030-08-29T18:00:00.000Z', opportunityScarcity: 0.8,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
};

test('existing Google and Ticketmaster records normalize into one provider-independent model', () => {
  const normalized = [place, event].map((candidate) => normalizeDiscoveryCandidate(candidate, retrievedAt));
  assert.deepEqual(normalized.map(({ title }) => title), ['London Eye', 'London Eye Experience']);
  assert.deepEqual(normalized.map(({ provenance }) => provenance[0]?.sourceId), ['google-places', 'ticketmaster']);
  assert.ok(normalized.every((candidate) => candidate.recommendationCandidate));
});

test('provider adapters consume the same DiscoveryContext without changing live request count', async () => {
  const seen: DiscoveryContext[] = [];
  const google = new GooglePlacesProvider({
    provider: 'google_maps',
    semantic: { status: 'disabled', async discover() { return { candidates: [], health: 'UNAVAILABLE', semanticGrounding: 'disabled' }; } },
    async discoverStructured(received) {
      seen.push(received);
      return { candidates: [place], health: 'HEALTHY', semanticGrounding: 'disabled' };
    },
  });
  const ticketmaster = new TicketmasterProvider({
    provider: 'ticketmaster',
    async discover(received) {
      seen.push(received);
      return { candidates: [event], health: 'HEALTHY' };
    },
  });
  const result = await searchDiscoveryProviders([google, ticketmaster], context, options);
  assert.deepEqual(seen, [context, context]);
  assert.equal(result.candidates.length, 2);
  assert.deepEqual(result.health.map(({ status }) => status), ['HEALTHY', 'HEALTHY']);
});

test('provider failure degrades independently while another valid provider remains usable', async () => {
  const source: SourceDefinition = {
    id: 'test', name: 'Test', sourceType: 'PLACES', categories: [], accessMethod: 'OFFICIAL_API',
    authority: 'GOOGLE', enabled: true, priority: 1, legalUsageStatus: 'APPROVED',
  };
  const provider = (id: string, search: DiscoveryProvider['search']): DiscoveryProvider => ({
    id, source: { ...source, id }, search, normalize: () => [], sourceConfidence: () => 1,
  });
  const failed = provider('ticketmaster-test', async () => { throw new Error('provider unavailable'); });
  const healthy = provider('google-test', async () => ({
    candidates: [normalizeDiscoveryCandidate(place, retrievedAt)],
    health: { providerId: 'google-test', status: 'HEALTHY', lastSuccess: retrievedAt },
  }));
  const result = await searchDiscoveryProviders([failed, healthy], context, options);
  assert.equal(result.candidates.length, 1);
  assert.deepEqual(result.health.map(({ status }) => status), ['UNAVAILABLE', 'HEALTHY']);
});

test('source registry is regional configuration, not city-specific recommendation logic', () => {
  const registry = createSourceRegistry([
    { id: 'london', name: 'Visit London', sourceType: 'TOURISM', city: 'London', country: 'GB', categories: [], accessMethod: 'TOURISM', authority: 'TOURISM', enabled: true, priority: 5, legalUsageStatus: 'APPROVED' },
    { id: 'tokyo', name: 'Visit Tokyo', sourceType: 'TOURISM', city: 'Tokyo', country: 'JP', categories: [], accessMethod: 'TOURISM', authority: 'TOURISM', enabled: true, priority: 5, legalUsageStatus: 'APPROVED' },
  ]);
  assert.deepEqual(registry.enabledFor({ city: 'London', country: 'GB' }).map(({ id }) => id), ['london']);
  assert.deepEqual(registry.enabledFor({ city: 'Tokyo', country: 'JP' }).map(({ id }) => id), ['tokyo']);
});

test('multi-source London Eye evidence resolves to one canonical opportunity when corroborated', () => {
  const records = [
    activity({ title: 'London Eye', latitude: 51.5033, longitude: -0.1195, address: 'Riverside Building, London', provenance: [evidence('google', 'GOOGLE')] }),
    activity({ title: 'London Eye Experience', latitude: 51.50331, longitude: -0.11951, address: 'Riverside Building, London', provenance: [evidence('ticket', 'TICKETING')] }),
    activity({ title: 'London Eye', latitude: 51.50329, longitude: -0.11952, address: 'Riverside Building, London', provenance: [evidence('official', 'OFFICIAL_VENUE')] }),
    activity({ title: 'Visit London Eye', latitude: 51.50332, longitude: -0.11949, address: 'Riverside Building, London', provenance: [evidence('tourism', 'TOURISM')] }),
  ];
  const resolved = createEntityResolution().resolve(records);
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0]?.provenance.length, 4);
});

test('different events at one venue remain separate canonical opportunities', () => {
  const comedy = activity({ kind: 'EVENT', title: 'Comedy Night', venueName: 'Theatre Royal', latitude: 51.5, longitude: -0.1, startsAt: '2030-08-29T19:00:00.000Z' });
  const music = activity({ kind: 'EVENT', title: 'Late Music', venueName: 'Theatre Royal', latitude: 51.5, longitude: -0.1, startsAt: '2030-08-29T21:00:00.000Z' });
  assert.equal(createEntityResolution().resolve([comedy, music]).length, 2);
});

test('field-specific authority resolves a source conflict to official time and preserves blog provenance', () => {
  const blog = activity({
    kind: 'EVENT', title: 'River Concert', venueName: 'River Stage', latitude: 51.5, longitude: -0.1,
    startsAt: '2030-08-30T20:00:00.000Z', provenance: [evidence('blog', 'BLOG', ['startTime'])],
    fieldConfidence: { startTime: { value: '2030-08-30T20:00:00.000Z', confidence: 0.7, sourceId: 'blog' } },
  });
  const official = activity({
    kind: 'EVENT', title: 'River Concert', venueName: 'River Stage', latitude: 51.5, longitude: -0.1,
    startsAt: '2030-08-31T20:00:00.000Z', provenance: [evidence('official', 'OFFICIAL_ORGANIZER', ['startTime'])],
    fieldConfidence: { startTime: { value: '2030-08-31T20:00:00.000Z', confidence: 0.95, sourceId: 'official' } },
  });
  const merged = createEntityResolution().resolve([blog, official])[0]!;
  assert.equal(merged.startsAt, official.startsAt);
  assert.deepEqual(new Set(merged.provenance.map(({ sourceId }) => sourceId)), new Set(['blog', 'official']));
});

test('field confidence can independently trust official time and Google location', () => {
  const official = activity({
    kind: 'EVENT', title: 'Museum Late', startsAt: '2030-08-29T19:00:00.000Z',
    provenance: [evidence('official', 'OFFICIAL_ORGANIZER', ['startTime'])],
    fieldConfidence: { startTime: { value: '2030-08-29T19:00:00.000Z', confidence: 0.96, sourceId: 'official' } },
  });
  const google = activity({
    title: 'Museum Late', latitude: 51.501, longitude: -0.12, address: 'Museum Road',
    provenance: [evidence('google', 'GOOGLE', ['location'])],
    fieldConfidence: { location: { value: { latitude: 51.501, longitude: -0.12 }, confidence: 0.99, sourceId: 'google' } },
  });
  const merged = fieldAuthorityVerificationEngine.merge([official, google]);
  assert.equal(merged.fieldConfidence.startTime?.sourceId, 'official');
  assert.equal(merged.fieldConfidence.location?.sourceId, 'google');
});

test('Schema.org Event fixtures parse offline and preserve unknown or invalid state', async () => {
  const fixtures = JSON.parse(await readFile(resolve(directory, 'fixtures/structured-events.json'), 'utf8')) as Record<string, unknown>;
  const source: SourceDefinition = {
    id: 'official-events', name: 'Official Events', domain: 'events.example', sourceType: 'STRUCTURED_EVENTS',
    categories: ['events'], accessMethod: 'STRUCTURED_WEB', authority: 'OFFICIAL_ORGANIZER', enabled: true,
    priority: 10, legalUsageStatus: 'APPROVED',
  };
  const parse = (name: string) => schemaOrgEventParser.parse(fixtures[name], {
    source, sourceUrl: `https://events.example/${name}`, retrievedAt,
  })[0]!;
  assert.equal(parse('valid').eligibilityStatus, 'RECOMMENDATION_ELIGIBLE');
  assert.equal(parse('cancelled').eligibilityStatus, 'HARD_INVALID');
  assert.equal(parse('missingDatetime').eligibilityStatus, 'NEEDS_VERIFICATION');
  assert.equal(parse('missingVenue').eligibilityStatus, 'NEEDS_VERIFICATION');
  assert.deepEqual([parse('priced').priceMin, parse('priced').currency], [25, 'AUD']);
  assert.deepEqual([parse('free').priceMin, parse('free').free], [0, true]);
});

test('raw web discoveries cannot directly become recommendations', async () => {
  const lead = activity({
    title: 'Unverified web lead',
    provenance: [evidence('web-search', 'TRUSTED_WEB')],
    verificationStatus: 'DISCOVERY_ONLY',
    eligibilityStatus: 'DISCOVERY_ONLY',
    recommendationCandidate: place,
  });
  assert.equal(isRecommendationEligible(lead), false);
  const validation = await localFinalRecommendationValidator.validate(lead, context);
  assert.deepEqual(validation, { valid: false, reason: 'UNVERIFIED' });
});
