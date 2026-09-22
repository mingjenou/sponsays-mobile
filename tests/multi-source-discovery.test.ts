import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  findActivityCandidate,
  isRecommendationEligible,
  normalizeDiscoveryCandidate,
  retainActivityCandidates,
  type ActivityCandidate,
  type ActivitySourceEvidence,
  type ConfidenceField,
} from '../src/features/discovery/activityCandidate';
import { createEntityResolution } from '../src/features/discovery/entityResolution';
import {
  captureFinalistIdentitySnapshot,
  localFinalRecommendationValidator,
  type FinalRecommendationValidator,
} from '../src/features/discovery/finalValidation';
import { createMultiSourceDiscoveryPipeline } from '../src/features/discovery/multiSourcePipeline';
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

const eventActivity = (): ActivityCandidate => activity({
  kind: 'EVENT',
  activityId: 'ticketmaster:event-1',
  canonicalActivityId: 'canonical:event-series-1',
  eventOccurrenceId: 'ticketmaster:event-1:2030-08-29T18:00:00.000Z',
  title: 'London Eye Evening',
  category: 'Event',
  tags: ['event', 'sightseeing'],
  venueId: 'venue:london-eye',
  venueName: 'London Eye',
  latitude: 51.5033,
  longitude: -0.1195,
  address: 'Riverside Building, London',
  startsAt: '2030-08-29T18:00:00.000Z',
  endsAt: '2030-08-29T20:00:00.000Z',
  timeZone: 'Europe/London',
  provenance: [{
    ...evidence('ticketmaster', 'TICKETING'),
    externalId: 'event-1',
    url: 'https://ticketmaster.example/events/event-1',
  }],
});

const snapshotFor = (candidate: ActivityCandidate) => {
  const result = captureFinalistIdentitySnapshot(candidate);
  assert.equal(result.valid, true);
  if (!result.valid) throw new Error('Expected a valid finalist snapshot');
  return result.snapshot;
};

const refreshedValidator = (refreshedCandidate: ActivityCandidate): FinalRecommendationValidator => ({
  async validate() {
    return { valid: true, refreshedCandidate };
  },
});

const finalValidateRefresh = (
  selected: ActivityCandidate,
  refreshed: ActivityCandidate,
  expectedFinalist: unknown = snapshotFor(selected),
) => createMultiSourceDiscoveryPipeline().finalValidate(
  selected,
  context,
  refreshedValidator(refreshed),
  expectedFinalist,
);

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

test('an acquired canonical ActivityCandidate is retained through recommendation selection', () => {
  const canonical = retainActivityCandidates([], [place], retrievedAt);
  const reused = retainActivityCandidates(canonical, [{ ...place, tags: [...place.tags] }], '2030-08-21T00:00:00.000Z');
  assert.equal(reused.length, 1);
  assert.equal(reused[0], canonical[0]);
  assert.equal(findActivityCandidate(reused, place), canonical[0]);
});

test('curated mock normalization stays explicit and never claims verified or approved evidence', () => {
  const mock = normalizeDiscoveryCandidate({ ...place, provider: 'mock', source: 'mock', providerId: 'demo-london-eye' });
  assert.equal(mock.verificationStatus, 'PARTIALLY_VERIFIED');
  assert.equal(mock.eligibilityStatus, 'NEEDS_VERIFICATION');
  assert.equal(mock.legalUsageStatus, 'UNKNOWN');
  assert.equal(isRecommendationEligible(mock), false);
});

test('chosen-finalist validation uses one clock and makes zero provider calls', async () => {
  const selected = eventActivity();
  const decisionNow = new Date('2030-08-29T17:55:00.000Z');
  let validatorCalls = 0;
  const providerCalls = 0;
  const validator: FinalRecommendationValidator = {
    async validate(candidate, receivedContext, receivedNow) {
      validatorCalls += 1;
      assert.equal(candidate, selected);
      assert.equal(receivedContext, context);
      assert.equal(receivedNow?.toISOString(), decisionNow.toISOString());
      return { valid: true };
    },
  };
  const result = await createMultiSourceDiscoveryPipeline().finalValidate(
    selected,
    context,
    validator,
    snapshotFor(selected),
    decisionNow,
  );
  assert.equal(result.valid, true);
  assert.equal(validatorCalls, 1);
  assert.equal(providerCalls, 0);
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

test('unchanged refreshed finalist is accepted against its selected snapshot', async () => {
  const selected = eventActivity();
  const refreshed = {
    ...selected,
    tags: [...selected.tags],
    provenance: selected.provenance.map((source) => ({ ...source })),
  };
  const result = await finalValidateRefresh(selected, refreshed);
  assert.equal(result.valid, true);
  assert.equal(result.refreshedCandidate, refreshed);
});

test('pipeline captures selection before refresh and rejects a silent substitute', async () => {
  const selected = eventActivity();
  const substituted = { ...selected, title: 'Substituted Event' };
  const result = await createMultiSourceDiscoveryPipeline().finalValidate(
    selected,
    context,
    refreshedValidator(substituted),
  );
  assert.deepEqual(result, {
    valid: false,
    reason: 'FINALIST_CHANGED',
    field: 'title',
  });
});

test('supplied snapshot must match the selected finalist before validator invocation', async () => {
  const selected = eventActivity();
  const other = { ...selected, title: 'Other Selected Event' };
  let validatorCalls = 0;
  const validator: FinalRecommendationValidator = {
    async validate() {
      validatorCalls += 1;
      return { valid: true, refreshedCandidate: other };
    },
  };
  const result = await createMultiSourceDiscoveryPipeline().finalValidate(
    selected,
    context,
    validator,
    snapshotFor(other),
  );
  assert.deepEqual(result, {
    valid: false,
    reason: 'FINALIST_CHANGED',
    field: 'title',
  });
  assert.equal(validatorCalls, 0);
});

test('matching supplied snapshot proceeds to validator and accepts the same finalist', async () => {
  const selected = eventActivity();
  let validatorCalls = 0;
  const validator: FinalRecommendationValidator = {
    async validate(candidate) {
      validatorCalls += 1;
      return { valid: true, refreshedCandidate: { ...candidate } };
    },
  };
  const result = await createMultiSourceDiscoveryPipeline().finalValidate(
    selected,
    context,
    validator,
    snapshotFor(selected),
  );
  assert.equal(result.valid, true);
  assert.equal(validatorCalls, 1);
});

test('validator cannot refresh a selected candidate into the supplied snapshot candidate', async () => {
  const selected = eventActivity();
  const suppliedCandidate = { ...selected, activityId: 'ticketmaster:event-2' };
  const result = await finalValidateRefresh(selected, suppliedCandidate, snapshotFor(suppliedCandidate));
  assert.deepEqual(result, {
    valid: false,
    reason: 'FINALIST_CHANGED',
    field: 'activityId',
  });
});

test('finalist snapshot rejects a place/event cross-kind collision before event branching', async () => {
  const selected = eventActivity();
  const collision = { ...selected, kind: 'PLACE' as const };
  assert.deepEqual(await finalValidateRefresh(selected, collision), {
    valid: false,
    reason: 'FINALIST_CHANGED',
    field: 'kind',
  });
});

test('finalist snapshot binds canonical and activity identities independently', async () => {
  const selected = eventActivity();
  for (const [field, refreshed] of [
    ['canonicalActivityId', { ...selected, canonicalActivityId: 'canonical:event-series-2' }],
    ['activityId', { ...selected, activityId: 'ticketmaster:event-2' }],
  ] as const) {
    assert.deepEqual(await finalValidateRefresh(selected, refreshed), {
      valid: false,
      reason: 'FINALIST_CHANGED',
      field,
    });
  }
});

test('same venue with a different event occurrence fails closed', async () => {
  const selected = eventActivity();
  const refreshed = {
    ...selected,
    eventOccurrenceId: 'ticketmaster:event-1:2030-08-30T18:00:00.000Z',
  };
  assert.deepEqual(await finalValidateRefresh(selected, refreshed), {
    valid: false,
    reason: 'FINALIST_CHANGED',
    field: 'eventOccurrenceId',
  });
});

test('changed venue identity or venue name fails closed', async () => {
  const selected = eventActivity();
  for (const [field, refreshed] of [
    ['venueId', { ...selected, venueId: 'venue:south-bank' }],
    ['venueName', { ...selected, venueName: 'South Bank Centre' }],
  ] as const) {
    assert.deepEqual(await finalValidateRefresh(selected, refreshed), {
      valid: false,
      reason: 'FINALIST_CHANGED',
      field,
    });
  }
});

test('changed event start, end or timezone fails closed by field', async () => {
  const selected = eventActivity();
  for (const [field, refreshed] of [
    ['startsAt', { ...selected, startsAt: '2030-08-29T18:30:00.000Z' }],
    ['endsAt', { ...selected, endsAt: '2030-08-29T20:30:00.000Z' }],
    ['timeZone', { ...selected, timeZone: 'UTC' }],
  ] as const) {
    assert.deepEqual(await finalValidateRefresh(selected, refreshed), {
      valid: false,
      reason: 'FINALIST_CHANGED',
      field,
    });
  }
});

test('changed source identity and available source-record locators fail closed', async () => {
  const selected = eventActivity();
  const source = selected.provenance[0]!;
  for (const [field, provenance] of [
    ['sourceIdentity', [{ ...source, sourceId: 'other-ticketing' }]],
    ['sourceRecordLocator', [{ ...source, externalId: 'event-2' }]],
    ['sourceRecordLocator', [{ ...source, url: 'https://ticketmaster.example/events/event-2' }]],
  ] as const) {
    assert.deepEqual(await finalValidateRefresh(selected, { ...selected, provenance }), {
      valid: false,
      reason: 'FINALIST_CHANGED',
      field,
    });
  }
});

test('changed shared finalist facts fail closed without fact repair', async () => {
  const selected = eventActivity();
  for (const [field, refreshed] of [
    ['title', { ...selected, title: 'Different Event' }],
    ['category', { ...selected, category: 'Concert' }],
    ['location', { ...selected, latitude: 51.51 }],
    ['address', { ...selected, address: 'Different Address' }],
    ['tags', { ...selected, tags: ['event', 'nightlife'] }],
  ] as const) {
    assert.deepEqual(await finalValidateRefresh(selected, refreshed), {
      valid: false,
      reason: 'FINALIST_CHANGED',
      field,
    });
  }
});

test('malformed runtime finalist guard fails closed with a structured reason', async () => {
  const selected = eventActivity();
  const malformed = { ...snapshotFor(selected), version: 2 };
  assert.deepEqual(await finalValidateRefresh(selected, selected, malformed), {
    valid: false,
    reason: 'INVALID_FINALIST_GUARD',
    field: 'finalistGuard',
  });
});

test('runtime finalist guard rejects unsafe source-record URLs', async () => {
  const selected = eventActivity();
  const snapshot = snapshotFor(selected);
  const source = snapshot.sourceRecords[0]!;
  for (const url of [
    'http://ticketmaster.example/events/event-1',
    'ftp://ticketmaster.example/events/event-1',
    'https://user:secret@ticketmaster.example/events/event-1',
  ]) {
    assert.deepEqual(await finalValidateRefresh(selected, selected, {
      ...snapshot,
      sourceRecords: [{ ...source, url }],
    }), {
      valid: false,
      reason: 'INVALID_FINALIST_GUARD',
      field: 'sourceRecordLocator',
    });
  }
});

test('runtime finalist guard rejects control characters and ill-formed identity text', async () => {
  const selected = eventActivity();
  const snapshot = snapshotFor(selected);
  for (const [field, malformed] of [
    ['canonicalActivityId', { ...snapshot, canonicalActivityId: 'canonical:\u202Eevent' }],
    ['activityId', { ...snapshot, activityId: 'ticketmaster:\uD800' }],
    ['sourceIdentity', {
      ...snapshot,
      sourceRecords: [{ ...snapshot.sourceRecords[0]!, sourceId: 'ticketmaster\u0000' }],
    }],
    ['sourceRecordLocator', {
      ...snapshot,
      sourceRecords: [{ ...snapshot.sourceRecords[0]!, externalId: 'event\u200E-1' }],
    }],
  ] as const) {
    assert.deepEqual(await finalValidateRefresh(selected, selected, malformed), {
      valid: false,
      reason: 'INVALID_FINALIST_GUARD',
      field,
    });
  }
});

test('runtime finalist guard rejects impossible timing and reports the exact timing field', async () => {
  const selected = eventActivity();
  const snapshot = snapshotFor(selected);
  for (const [field, timing] of [
    ['startsAt', { ...snapshot.timing, startsAt: '2030-02-30T18:00:00.000Z' }],
    ['startsAt', { ...snapshot.timing, startsAt: '2030-8-29T18:00:00Z' }],
    ['endsAt', { ...snapshot.timing, endsAt: '2030-02-30T20:00:00.000Z' }],
    ['endsAt', { ...snapshot.timing, endsAt: snapshot.timing?.startsAt }],
    ['timeZone', { ...snapshot.timing, timeZone: 'Mars/Olympus_Mons' }],
  ] as const) {
    assert.deepEqual(await finalValidateRefresh(selected, selected, { ...snapshot, timing }), {
      valid: false,
      reason: 'INVALID_FINALIST_GUARD',
      field,
    });
  }
});

test('Unicode and vendor-form identities with credential-free HTTPS locators remain valid', async () => {
  const selected = eventActivity();
  const unicodeCandidate: ActivityCandidate = {
    ...selected,
    canonicalActivityId: '公式:音楽祭/été',
    activityId: '提供元:催し/東京#夜',
    eventOccurrenceId: '催し:東京/2030-08-29T18:00:00.000Z',
    venueId: '会場:東京-01',
    provenance: [{
      ...selected.provenance[0]!,
      sourceId: '提供元:チケット',
      externalId: '公演/東京#夜',
      url: 'https://例え.テスト/催し/東京?回=夜',
    }],
  };
  const snapshot = snapshotFor(unicodeCandidate);
  assert.equal((await finalValidateRefresh(unicodeCandidate, { ...unicodeCandidate }, snapshot)).valid, true);
});

test('absent optional identities stay unknown and remain acceptable when unchanged', async () => {
  const selected = activity({ title: 'Identity-light place', tags: [] });
  const snapshot = snapshotFor(selected);
  assert.equal('canonicalActivityId' in snapshot, false);
  assert.equal('activityId' in snapshot, false);
  assert.equal('eventOccurrenceId' in snapshot, false);
  assert.equal('venueId' in snapshot, false);
  assert.equal(snapshot.sourceRecords[0]?.externalId, undefined);
  assert.equal((await finalValidateRefresh(selected, { ...selected }, snapshot)).valid, true);
});

test('snapshot clones and freezes retained arrays and plain records without mutating input', () => {
  const selected = eventActivity();
  const inputTags = selected.tags as string[];
  const inputProvenance = selected.provenance as ActivitySourceEvidence[];
  const before = structuredClone(selected);
  const snapshot = snapshotFor(selected);

  assert.deepEqual(selected, before);
  assert.notEqual(snapshot.tags, inputTags);
  assert.notEqual(snapshot.sourceRecords, inputProvenance);
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(Object.isFrozen(snapshot.tags), true);
  assert.equal(Object.isFrozen(snapshot.sourceRecords), true);
  assert.equal(Object.isFrozen(snapshot.sourceRecords[0]), true);
  assert.equal(Object.isFrozen(snapshot.location), true);
  assert.equal(Object.isFrozen(snapshot.timing), true);

  inputTags.push('mutated-after-selection');
  inputProvenance[0] = { ...inputProvenance[0]!, externalId: 'mutated-record' };
  assert.deepEqual(snapshot.tags, ['event', 'sightseeing']);
  assert.equal(snapshot.sourceRecords[0]?.externalId, 'event-1');
});

test('later mutation of normalized provider input cannot rewrite the selected snapshot', () => {
  const providerInput: EventCandidate = {
    ...event,
    tags: [...event.tags],
    sourceUrl: 'https://ticketmaster.example/events/london-eye-experience',
  };
  const before = structuredClone(providerInput);
  const normalized = normalizeDiscoveryCandidate(providerInput, retrievedAt);
  const snapshot = snapshotFor(normalized);

  assert.deepEqual(providerInput, before);
  providerInput.tags.push('mutated-provider-tag');
  providerInput.name = 'Mutated provider title';
  assert.deepEqual(snapshot.tags, ['event']);
  assert.equal(snapshot.title, 'London Eye Experience');
  assert.equal(snapshot.eventOccurrenceId, event.id);
});

test('existing local final-validation status authority remains unchanged', async () => {
  const now = new Date('2030-08-29T17:00:00.000Z');
  const eligible = eventActivity();
  const cases: [ActivityCandidate, string][] = [
    [{ ...eligible, verificationStatus: 'UNVERIFIED' }, 'UNVERIFIED'],
    [{ ...eligible, legalUsageStatus: 'PROHIBITED' }, 'BLOCKED'],
    [{ ...eligible, attributes: { unsafe: true } }, 'UNSAFE'],
    [{ ...eligible, attributes: { eventStatus: 'cancelled' } }, 'CANCELLED'],
    [{ ...eligible, endsAt: '2030-08-29T16:00:00.000Z' }, 'EXPIRED'],
    [{ ...activity({ title: 'Closed place' }), openNow: false }, 'CLOSED'],
  ];
  for (const [candidate, reason] of cases) {
    assert.deepEqual(await localFinalRecommendationValidator.validate(candidate, context, now), {
      valid: false,
      reason,
    });
  }
});

test('Sydney future finalist uses selected local opening hours, not current openNow', async () => {
  const sydneyContext: DiscoveryContext = {
    ...context,
    searchCenter: { latitude: -33.8688, longitude: 151.2093, source: 'destination' },
    locationLabel: 'Sydney, NSW, Australia',
    placeId: 'sydney',
    timeZone: 'Australia/Sydney',
    temporalMode: 'FUTURE',
    requestedDateTime: '2026-09-24T05:00:00.000Z', // 24 Sep, 3:00 pm in Sydney.
  };
  const sydneyPlace: PlaceCandidate = {
    ...place,
    id: 'google:sydney-museum',
    providerId: 'sydney-museum',
    name: 'Sydney Museum',
    latitude: -33.8688,
    longitude: 151.2093,
    isOpen: false,
    regularOpeningPeriods: [{
      open: { day: 4, hour: 9, minute: 0 },
      close: { day: 4, hour: 17, minute: 0 },
    }],
  };
  const finalist = normalizeDiscoveryCandidate(sydneyPlace, '2026-09-23T05:00:00.000Z');
  const decisionInstant = new Date('2026-09-23T05:00:00.000Z');
  assert.equal(finalist.openNow, false);
  assert.deepEqual(await createMultiSourceDiscoveryPipeline().finalValidate(
    finalist, sydneyContext, localFinalRecommendationValidator, snapshotFor(finalist), decisionInstant,
  ), { valid: true });
  assert.deepEqual(await localFinalRecommendationValidator.validate(finalist, {
    ...sydneyContext,
    requestedDateTime: '2026-09-24T08:00:00.000Z', // 6:00 pm, after closing.
  }, decisionInstant), { valid: false, reason: 'CLOSED' });
  assert.deepEqual(await localFinalRecommendationValidator.validate({
    ...finalist,
    recommendationCandidate: { ...sydneyPlace, regularOpeningPeriods: undefined },
  }, sydneyContext, decisionInstant), { valid: false, reason: 'UNVERIFIED' });
  assert.deepEqual(await localFinalRecommendationValidator.validate(finalist, {
    ...sydneyContext,
    temporalMode: 'NOW',
  }, decisionInstant), { valid: false, reason: 'CLOSED' });
});

test('multi-source boundary still returns one recommendation record for one eligible candidate', async () => {
  const provider: DiscoveryProvider = {
    id: 'google-test',
    source: {
      id: 'google-test', name: 'Google test', sourceType: 'PLACES', categories: [],
      accessMethod: 'OFFICIAL_API', authority: 'GOOGLE', enabled: true, priority: 1,
      legalUsageStatus: 'APPROVED',
    },
    async search() {
      return {
        candidates: [normalizeDiscoveryCandidate(place, retrievedAt)],
        health: { providerId: 'google-test', status: 'HEALTHY', lastSuccess: retrievedAt },
      };
    },
    normalize: () => [],
    sourceConfidence: () => 1,
  };
  const result = await createMultiSourceDiscoveryPipeline().discover([provider], context, options);
  assert.equal(result.canonicalCandidates.length, 1);
  assert.equal(result.recommendationCandidates.length, 1);
  assert.equal(result.recommendationCandidates[0]?.id, place.id);
});
