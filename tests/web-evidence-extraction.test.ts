import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';

import {
  extractStructuredEventsFromHtml,
  inspectBraveWebLeads,
  inspectWebSource,
  isUnsafeInspectionHostname,
  MAX_WEB_SOURCE_INSPECTIONS_PER_SEARCH,
  MAX_WEB_SOURCE_REDIRECTS,
  MAX_WEB_SOURCE_RESPONSE_BYTES,
  parseInspectableSourceUrl,
  WEB_SOURCE_TIMEOUT_MS,
} from '../supabase/functions/_shared/webSourceInspection';
import type { NormalizedBraveLead } from '../supabase/functions/_shared/braveWebSearch';
import { isRecommendationEligible } from '../src/features/discovery/activityCandidate';
import { entityResolution } from '../src/features/discovery/entityResolution';
import {
  createWebEvidenceSourceRegistry,
  sourceDefinitionForWebEvidence,
  verifyExtractedWebEvidence,
} from '../src/features/discovery/searchIntelligence/webEvidenceVerification';
import type {
  PlannedSearchQuery,
  ResolvedTimeWindow,
  SearchFreshnessPolicy,
} from '../src/features/discovery/searchIntelligence/types';
import type { WebStructuredSourceInspection } from '../src/features/discovery/searchIntelligence/webSearchGateway';
import type { SourceDefinition } from '../src/features/discovery/sourceRegistry';
import { schemaOrgEventParser } from '../src/features/discovery/structuredEvent';
import type { DiscoveryContext } from '../src/features/discovery/context';
import { SupabaseWebSearchGateway } from '../src/features/discovery/searchIntelligence/supabaseWebSearchGateway';

const fixtures = resolve('tests/fixtures/web-evidence');
const retrievedAt = '2030-08-20T10:00:00.000Z';
const window: ResolvedTimeWindow = {
  startsAt: '2030-08-20T08:00:00.000Z',
  endsAt: '2030-08-20T13:59:00.000Z',
  timeZone: 'Australia/Adelaide',
  dateKey: '2030-08-20',
  label: 'tonight',
};
const freshnessPolicy: SearchFreshnessPolicy = {
  requirement: 'LIVE',
  maximumAgeMinutes: 30,
  preferredSourceClasses: ['STRUCTURED_EVENTS', 'WEB_DISCOVERY'],
  requiresLiveVerification: true,
};

const html = (name: string): Promise<string> => readFile(resolve(fixtures, name), 'utf8');
const publicDns = async (): Promise<readonly string[]> => ['93.184.216.34'];
const htmlResponse = (body: string, headers: Record<string, string> = {}): Response => new Response(body, {
  status: 200,
  headers: { 'Content-Type': 'text/html; charset=utf-8', ...headers },
});
const braveLead = (index: number, url = `https://events${index}.example/item`): NormalizedBraveLead => ({
  kind: 'DISCOVERY_LEAD',
  title: `Lead ${index}`,
  url,
  snippet: 'Discovery only.',
  sourceDomain: new URL(url).hostname,
  retrievedAt,
});
const inspectionFromHtml = async (
  fixture: string,
  sourceDomain = 'official.example',
): Promise<WebStructuredSourceInspection> => {
  const extracted = extractStructuredEventsFromHtml(await html(fixture));
  return {
    sourceDomain,
    sourceUrl: `https://${sourceDomain}/event`,
    status: extracted.structuredEvents.length ? 'INSPECTED' : 'NO_STRUCTURED_EVENT',
    retrievedAt,
    latencyMs: 5,
    structuredEvents: extracted.structuredEvents,
    diagnostics: {
      jsonLdBlockCount: extracted.jsonLdBlockCount,
      parseFailureCount: extracted.parseFailureCount,
      redirectCount: 0,
      bytesRead: 1_000,
    },
  };
};

const officialSource: SourceDefinition = {
  id: 'official-events',
  name: 'Official Events',
  domain: 'official.example',
  sourceType: 'STRUCTURED_EVENTS',
  categories: ['events'],
  accessMethod: 'STRUCTURED_WEB',
  authority: 'OFFICIAL_ORGANIZER',
  enabled: true,
  priority: 100,
  parser: 'schema.org/Event',
  legalUsageStatus: 'APPROVED',
  allowedUses: ['SEARCH_DISCOVERY', 'STRUCTURED_EVENT_FACTS', 'ATTRIBUTION_LINK'],
};
const secondarySource: SourceDefinition = {
  ...officialSource,
  id: 'secondary-events',
  name: 'Secondary Events',
  domain: 'secondary.example',
  authority: 'TRUSTED_WEB',
  webClassification: 'CORROBORATED',
  legalUsageStatus: 'APPROVED',
  allowedUses: ['SEARCH_DISCOVERY', 'STRUCTURED_EVENT_FACTS', 'ATTRIBUTION_LINK'],
};
const sourceRegistry = createWebEvidenceSourceRegistry([officialSource, secondarySource]);
const gatewayContext: DiscoveryContext = {
  locationMode: 'DESTINATION',
  searchCenter: { latitude: -34.9285, longitude: 138.6007, source: 'destination' },
  locationLabel: 'Adelaide, South Australia, Australia',
  placeId: 'adelaide',
  coarseLocality: { localityLabel: 'Adelaide', regionLabel: 'South Australia', countryCode: 'AU' },
  timeZone: 'Australia/Adelaide',
  temporalMode: 'NOW',
  requestedDateTime: retrievedAt,
  query: 'live music tonight',
  searchMode: 'TYPED_INTENT',
  filters: null,
};
const plannedQuery: PlannedSearchQuery = {
  id: 'web-evidence-query',
  query: 'live music tonight Adelaide',
  intent: 'live_music',
  timeWindow: window,
  priority: 1,
  sourceClasses: ['WEB_DISCOVERY'],
  requiresVerification: true,
  freshnessRequirement: 'LIVE',
  geographyStrategy: 'PRIMARY',
  recoveryStage: 'PRIMARY',
};

test('server inspection accepts HTTPS only and rejects local, private, credentialed and non-web targets', () => {
  assert.ok(parseInspectableSourceUrl('https://events.example/item'));
  [
    'http://events.example/item',
    'file:///tmp/page',
    'ftp://events.example/item',
    'data:text/html,event',
    'javascript:alert(1)',
    'https://localhost/event',
    'https://127.0.0.1/event',
    'https://[::1]/event',
    'https://10.0.0.1/event',
    'https://169.254.169.254/latest/meta-data',
    'https://user:password@events.example/event',
    'https://events.example:8443/event',
  ].forEach((value) => assert.equal(parseInspectableSourceUrl(value), undefined, value));
  assert.equal(isUnsafeInspectionHostname('metadata.google.internal'), true);
  assert.equal(isUnsafeInspectionHostname('192.168.1.20'), true);
  assert.equal(isUnsafeInspectionHostname('events.example'), false);
});

test('DNS-resolved private targets are rejected before fetch', async () => {
  let fetchCalls = 0;
  const result = await inspectWebSource(new URL('https://events.example/item'), {
    resolveDns: async () => ['10.0.0.4'],
    fetcher: async () => { fetchCalls += 1; return htmlResponse(''); },
  });
  assert.equal(result.status, 'UNSAFE_TARGET');
  assert.equal(fetchCalls, 0);
});

test('every redirect target is revalidated and private redirects are never fetched', async () => {
  let fetchCalls = 0;
  const result = await inspectWebSource(new URL('https://events.example/item'), {
    resolveDns: publicDns,
    fetcher: async () => {
      fetchCalls += 1;
      return new Response(null, { status: 302, headers: { Location: 'https://127.0.0.1/private' } });
    },
  });
  assert.equal(result.status, 'UNSAFE_TARGET');
  assert.equal(fetchCalls, 1);
});

test('redirect count is bounded to three', async () => {
  let fetchCalls = 0;
  const result = await inspectWebSource(new URL('https://events.example/0'), {
    resolveDns: publicDns,
    fetcher: async () => {
      fetchCalls += 1;
      return new Response(null, {
        status: 302,
        headers: { Location: `https://events.example/${fetchCalls}` },
      });
    },
  });
  assert.equal(MAX_WEB_SOURCE_REDIRECTS, 3);
  assert.equal(result.status, 'TOO_MANY_REDIRECTS');
  assert.equal(fetchCalls, 4);
});

test('inspection rejects non-HTML and responses over the byte cap', async () => {
  const nonHtml = await inspectWebSource(new URL('https://events.example/data'), {
    resolveDns: publicDns,
    fetcher: async () => new Response('{}', { headers: { 'Content-Type': 'application/json' } }),
  });
  assert.equal(nonHtml.status, 'NON_HTML');
  const oversized = await inspectWebSource(new URL('https://events.example/huge'), {
    resolveDns: publicDns,
    fetcher: async () => htmlResponse('small', { 'Content-Length': String(MAX_WEB_SOURCE_RESPONSE_BYTES + 1) }),
  });
  assert.equal(oversized.status, 'RESPONSE_TOO_LARGE');
});

test('streaming response cap stops oversized bodies without returning HTML', async () => {
  const huge = 'x'.repeat(MAX_WEB_SOURCE_RESPONSE_BYTES + 1);
  const result = await inspectWebSource(new URL('https://events.example/stream'), {
    resolveDns: publicDns,
    fetcher: async () => htmlResponse(huge),
  });
  assert.equal(result.status, 'RESPONSE_TOO_LARGE');
  assert.equal('html' in result, false);
  assert.equal(JSON.stringify(result).includes(huge.slice(0, 1_000)), false);
});

test('source fetch timeout is capped at six seconds and produces a safe status', async () => {
  const result = await inspectWebSource(new URL('https://events.example/slow'), {
    resolveDns: publicDns,
    timeoutMs: 5,
    fetcher: async (_input, init) => await new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const error = new Error('aborted');
        error.name = 'AbortError';
        reject(error);
      });
    }),
  });
  assert.equal(WEB_SOURCE_TIMEOUT_MS, 6_000);
  assert.equal(result.status, 'TIMEOUT');
});

test('server-owned Brave leads cap source inspection at three with no pagination or crawl', async () => {
  let calls = 0;
  const body = await html('valid-event.html');
  const result = await inspectBraveWebLeads(Array.from({ length: 8 }, (_, index) => braveLead(index)), {
    resolveDns: publicDns,
    fetcher: async () => { calls += 1; return htmlResponse(body); },
  });
  assert.equal(MAX_WEB_SOURCE_INSPECTIONS_PER_SEARCH, 3);
  assert.equal(result.diagnostics.attemptedCount, 3);
  assert.equal(calls, 3);
  assert.equal(result.diagnostics.structuredEventCount, 3);
});

test('client gateway requests inspection mode without accepting a caller URL and validates bounded evidence', async () => {
  let body: Readonly<Record<string, unknown>> | undefined;
  const inspection = await inspectionFromHtml('valid-event.html');
  const gateway = new SupabaseWebSearchGateway({
    context: gatewayContext,
    now: () => Date.parse(retrievedAt),
    invoke: async (_name, options) => {
      body = options.body;
      return {
        error: null,
        data: {
          health: 'HEALTHY',
          leads: [braveLead(1, 'https://official.example/event')],
          inspections: [inspection],
          diagnostics: {
            freshnessFilter: 'pd',
            inspectionAttemptedCount: 1,
            inspectionSuccessCount: 1,
            structuredEventCount: 1,
            inspectionParseFailureCount: 0,
            inspectionLatencyMs: 20,
          },
        },
      };
    },
  });
  const result = await gateway.inspectStructuredEvents(plannedQuery);
  assert.equal(result.status, 'SUCCESS');
  assert.equal(result.inspections.length, 1);
  assert.equal(result.inspectionDiagnostics.structuredEventCount, 1);
  assert.equal(body?.inspectionMode, 'STRUCTURED_EVENT_EVIDENCE');
  assert.equal('url' in body!, false);
  assert.equal('urls' in body!, false);
  assert.equal('headers' in body!, false);
});

test('single, graph, array and multiple JSON-LD blocks extract without JavaScript execution', async () => {
  const single = extractStructuredEventsFromHtml(await html('valid-event.html'));
  const graph = extractStructuredEventsFromHtml(await html('graph-event.html'));
  const array = extractStructuredEventsFromHtml(await html('array-events.html'));
  const mixed = extractStructuredEventsFromHtml(await html('malformed-and-valid.html'));
  assert.deepEqual(single.structuredEvents.map(({ name }) => name), ['Harbour Lights']);
  assert.deepEqual(graph.structuredEvents.map(({ name }) => name), ['Graph Music Night']);
  assert.deepEqual(array.structuredEvents.map(({ name }) => name), ['Early Set', 'Late Set']);
  assert.deepEqual(mixed.structuredEvents.map(({ name }) => name), ['Valid After Broken']);
  assert.equal(mixed.parseFailureCount, 1);
});

test('malformed, prose-only and huge irrelevant scripts cannot invent event facts', async () => {
  const noJsonLd = extractStructuredEventsFromHtml(await html('no-jsonld.html'));
  const hugeJsonLd = (await html('huge-irrelevant-script.html'))
    .replace('__HUGE_JSON_LD__', 'x'.repeat(128 * 1024 + 1));
  const huge = extractStructuredEventsFromHtml(hugeJsonLd);
  assert.deepEqual(noJsonLd.structuredEvents, []);
  assert.deepEqual(huge.structuredEvents, []);
  assert.equal(huge.parseFailureCount, 1);
});

test('approved official structured events retain bounded website copy as presentation-only text', async () => {
  const unsafe = extractStructuredEventsFromHtml(await html('unsafe-booking.html')).structuredEvents[0]!;
  assert.equal(unsafe.offers?.url, undefined);
  const sanitized = extractStructuredEventsFromHtml(
    await html('promotional-description.html'),
  ).structuredEvents[0]!;
  assert.equal(sanitized.name, 'Promotional Copy Event');
  assert.equal(sanitized.description, 'Amazing unbelievable event that will change your life.');
  const candidate = schemaOrgEventParser.parse(sanitized, {
    source: officialSource,
    sourceUrl: 'https://official.example/event',
    retrievedAt,
  })[0]!;
  assert.equal(candidate.description, sanitized.description);
  assert.equal(schemaOrgEventParser.parse(sanitized, {
    source: { ...officialSource, legalUsageStatus: 'REVIEW_REQUIRED' },
    sourceUrl: 'https://official.example/event',
    retrievedAt,
  })[0]?.description, undefined);
  assert.equal(schemaOrgEventParser.parse(sanitized, {
    source: secondarySource,
    sourceUrl: 'https://secondary.example/event',
    retrievedAt,
  })[0]?.description, undefined);

  const longName = extractStructuredEventsFromHtml(`<script type="application/ld+json">${JSON.stringify({
    '@type': 'Event', name: 'n'.repeat(400),
  })}</script>`).structuredEvents[0]!;
  assert.equal(longName.name?.length, 200);

  const trustedCandidate = schemaOrgEventParser.parse({
    '@type': 'Event', name: 'Trusted Event', description: 'Controlled provider description.',
  }, {
    source: officialSource,
    sourceUrl: 'https://official.example/trusted-feed',
    retrievedAt,
  })[0]!;
  assert.equal(trustedCandidate.description, 'Controlled provider description.');
});

test('the existing schema.org parser consumes sanitized payloads and defaults to FIXED_START', async () => {
  const inspection = await inspectionFromHtml('valid-event.html');
  const candidate = schemaOrgEventParser.parse(inspection.structuredEvents[0], {
    source: officialSource,
    sourceUrl: inspection.sourceUrl,
    retrievedAt,
  })[0]!;
  assert.equal(candidate.title, 'Harbour Lights');
  assert.equal(candidate.attendanceMode, 'FIXED_START');
  assert.equal(candidate.startsAt, '2030-08-20T09:30:00.000Z');
  assert.equal(candidate.freshness.lastVerifiedAt, retrievedAt);
  assert.equal(candidate.bookingUrl, 'https://tickets.example/harbour-lights');
});

test('missing start, venue or geo remain incomplete rather than gaining invented facts', async () => {
  const inspection = await inspectionFromHtml('incomplete-events.html');
  const candidates = inspection.structuredEvents.flatMap((payload) => schemaOrgEventParser.parse(payload, {
    source: officialSource,
    sourceUrl: inspection.sourceUrl,
    retrievedAt,
  }));
  assert.equal(candidates.length, 3);
  assert.ok(candidates.every(({ eligibilityStatus }) => eligibilityStatus === 'NEEDS_VERIFICATION'));
  assert.equal(candidates[0]?.startsAt, undefined);
  assert.equal(candidates[1]?.venueName, undefined);
  assert.equal(candidates[2]?.latitude, undefined);
});

test('a registered API provider domain is not automatically approved for web-page evidence', () => {
  const source = sourceDefinitionForWebEvidence('google.com');
  assert.equal(source.authority, 'UNKNOWN');
  assert.equal(source.legalUsageStatus, 'UNKNOWN');
  assert.equal(source.sourceType, 'WEB_DISCOVERY');
});

test('unknown web domains remain unapproved and never become recommendation eligible', async () => {
  const inspection = await inspectionFromHtml('valid-event.html', 'unknown.example');
  const lead = braveLead(1, 'https://unknown.example/event');
  const result = verifyExtractedWebEvidence({
    inspections: [inspection], leads: [lead], timeWindows: [window], freshnessPolicy,
    discoveryIntents: ['live_music'], originalQuery: 'live music tonight', now: new Date(retrievedAt),
  });
  assert.equal(sourceDefinitionForWebEvidence('unknown.example').authority, 'UNKNOWN');
  assert.equal(result.evidence.length, 0);
  assert.equal(result.canonicalCandidates.length, 0);
  assert.equal(result.discoveredPageCandidates[0]?.webClassification, 'DISCOVERY_ONLY');
  assert.equal(result.discoveredPageCandidates[0]?.eligibilityStatus, 'DISCOVERY_ONLY');
  assert.equal(result.pageOutcomes[0]?.sourceVerificationStatus, 'INSUFFICIENT_EVIDENCE');
  assert.equal(result.pageOutcomes[0]?.sourceAuthority, 'UNKNOWN');
  assert.equal(result.pageOutcomes[0]?.sourceClassification, 'DISCOVERY_ONLY');
  assert.equal(result.pageOutcomes[0]?.legalUsageStatus, 'UNKNOWN');
  assert.equal(result.diagnostics.sourceNotApprovedCount, 1);
  assert.equal(isRecommendationEligible(result.discoveredPageCandidates[0]!), false);
});

test('mixed approved and unknown pages keep source policy separate from canonical verification', async () => {
  const official = await inspectionFromHtml('valid-event.html', 'official.example');
  const unknown = await inspectionFromHtml('valid-event.html', 'unknown.example');
  const result = verifyExtractedWebEvidence({
    inspections: [unknown, official], timeWindows: [window], freshnessPolicy,
    discoveryIntents: ['live_music'], originalQuery: 'live music tonight',
    sourceRegistry, now: new Date(retrievedAt),
  });
  const officialPage = result.pageOutcomes.find(({ sourceDomain }) => sourceDomain === 'official.example');
  const unknownPage = result.pageOutcomes.find(({ sourceDomain }) => sourceDomain === 'unknown.example');
  assert.equal(result.canonicalCandidates.length, 1);
  assert.equal(result.evidence[0]?.verificationStatus, 'VERIFIED');
  assert.equal(result.canonicalCandidates[0]?.legalUsageStatus, 'APPROVED');
  assert.equal(officialPage?.sourceVerificationStatus, 'VERIFIED');
  assert.equal(officialPage?.sourceAuthority, 'OFFICIAL_ORGANIZER');
  assert.equal(officialPage?.legalUsageStatus, 'APPROVED');
  assert.equal(unknownPage?.sourceVerificationStatus, 'INSUFFICIENT_EVIDENCE');
  assert.equal(unknownPage?.sourceAuthority, 'UNKNOWN');
  assert.equal(unknownPage?.sourceClassification, 'DISCOVERY_ONLY');
  assert.equal(unknownPage?.legalUsageStatus, 'UNKNOWN');
  assert.equal(result.diagnostics.sourceNotApprovedCount, 1);
});

test('multiple Event nodes on one unknown page remain one discovery-only page and create no event facts', async () => {
  const result = verifyExtractedWebEvidence({
    inspections: [await inspectionFromHtml('array-events.html', 'unknown.example')],
    leads: [braveLead(1, 'https://unknown.example/event')],
    timeWindows: [window], freshnessPolicy, discoveryIntents: ['live_music'],
    originalQuery: 'live music tonight', now: new Date(retrievedAt),
  });
  assert.equal(result.canonicalCandidates.length, 0);
  assert.equal(result.discoveredPageCandidates.length, 1);
  assert.equal(result.pageOutcomes[0]?.structuredEventCount, 2);
  assert.equal(result.pageOutcomes[0]?.sourceVerificationStatus, 'INSUFFICIENT_EVIDENCE');
  assert.equal(result.diagnostics.sourceNotApprovedCount, 1);
});

test('every discovered page receives one of the four evidence classifications', () => {
  const corroborated: SourceDefinition = {
    ...officialSource,
    id: 'trusted-calendar',
    name: 'Trusted Calendar',
    domain: 'calendar.example',
    authority: 'TRUSTED_WEB',
    webClassification: 'CORROBORATED',
  };
  const discoveryOnly: SourceDefinition = {
    ...officialSource,
    id: 'community-blog',
    name: 'Community Blog',
    domain: 'blog.example',
    authority: 'BLOG',
    webClassification: 'DISCOVERY_ONLY',
  };
  const signalOnly: SourceDefinition = {
    ...officialSource,
    id: 'social-signal',
    name: 'Social Signal',
    domain: 'social.example',
    sourceType: 'SOCIAL_SIGNAL',
    accessMethod: 'SOCIAL_SIGNAL',
    authority: 'SOCIAL',
    webClassification: 'SIGNAL_ONLY',
  };
  const registry = createWebEvidenceSourceRegistry([
    { ...officialSource, webClassification: 'AUTHORITATIVE' },
    corroborated,
    discoveryOnly,
    signalOnly,
  ]);
  const leads = [
    braveLead(1, 'https://official.example/event'),
    braveLead(2, 'https://calendar.example/event'),
    braveLead(3, 'https://blog.example/event'),
    braveLead(4, 'https://social.example/event'),
  ];
  const result = verifyExtractedWebEvidence({
    inspections: [], leads, timeWindows: [window], freshnessPolicy,
    discoveryIntents: ['live_music'], originalQuery: 'live music tonight',
    sourceRegistry: registry, now: new Date(retrievedAt),
  });
  assert.deepEqual(result.discoveredPageCandidates.map(({ webClassification }) => webClassification), [
    'AUTHORITATIVE', 'CORROBORATED', 'DISCOVERY_ONLY', 'SIGNAL_ONLY',
  ]);
  assert.deepEqual(result.diagnostics.pageClassificationCounts, {
    AUTHORITATIVE: 1, CORROBORATED: 1, DISCOVERY_ONLY: 1, SIGNAL_ONLY: 1,
  });
  assert.ok(result.discoveredPageCandidates.every((candidate) => !isRecommendationEligible(candidate)));
});

test('two independent approved corroborated sources may verify one matching event', async () => {
  const corroboratedSource = (id: string, domain: string): SourceDefinition => ({
    ...officialSource,
    id,
    name: id,
    domain,
    authority: 'TRUSTED_WEB',
    webClassification: 'CORROBORATED',
    reliability: 0.85,
    allowedUses: ['SEARCH_DISCOVERY', 'STRUCTURED_EVENT_FACTS', 'ATTRIBUTION_LINK'],
  });
  const registry = createWebEvidenceSourceRegistry([
    corroboratedSource('calendar-one', 'calendar-one.example'),
    corroboratedSource('calendar-two', 'calendar-two.example'),
  ]);
  const result = verifyExtractedWebEvidence({
    inspections: [
      await inspectionFromHtml('valid-event.html', 'calendar-one.example'),
      await inspectionFromHtml('valid-event.html', 'calendar-two.example'),
    ],
    timeWindows: [window], freshnessPolicy, discoveryIntents: ['live_music'],
    originalQuery: 'live music tonight', sourceRegistry: registry, now: new Date(retrievedAt),
  });
  assert.equal(result.canonicalCandidates.length, 1);
  assert.equal(result.canonicalCandidates[0]?.provenance.length, 2);
  assert.equal(result.canonicalCandidates[0]?.webClassification, 'CORROBORATED');
  assert.equal(result.evidence[0]?.verificationStatus, 'VERIFIED');
  assert.equal(isRecommendationEligible({
    ...result.canonicalCandidates[0]!,
    recommendationCandidate: {
      id: 'test', providerId: 'test', kind: 'EVENT', provider: 'test', source: 'test',
      name: 'Harbour Lights', latitude: -34.92, longitude: 138.6, tags: [],
      startsAt: result.canonicalCandidates[0]!.startsAt!, attendanceMode: 'FIXED_START',
      opportunityScarcity: 1, verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
    },
  }), true);
});

test('one corroborated source and every signal-only source remain unable to create an event', async () => {
  const single: SourceDefinition = {
    ...officialSource,
    id: 'single-calendar',
    domain: 'single.example',
    authority: 'TRUSTED_WEB',
    webClassification: 'CORROBORATED',
    allowedUses: ['SEARCH_DISCOVERY', 'STRUCTURED_EVENT_FACTS'],
  };
  const signal: SourceDefinition = {
    ...officialSource,
    id: 'social-signal',
    domain: 'social.example',
    sourceType: 'SOCIAL_SIGNAL',
    accessMethod: 'SOCIAL_SIGNAL',
    authority: 'SOCIAL',
    webClassification: 'SIGNAL_ONLY',
  };
  const result = verifyExtractedWebEvidence({
    inspections: [
      await inspectionFromHtml('valid-event.html', 'single.example'),
      await inspectionFromHtml('valid-event.html', 'social.example'),
    ],
    leads: [braveLead(1, 'https://social.example/event')],
    timeWindows: [window], freshnessPolicy, discoveryIntents: ['live_music'],
    originalQuery: 'live music tonight',
    sourceRegistry: createWebEvidenceSourceRegistry([single, signal]),
    now: new Date(retrievedAt),
  });
  assert.equal(result.canonicalCandidates.length, 1);
  assert.equal(result.canonicalCandidates[0]?.eligibilityStatus, 'NEEDS_VERIFICATION');
  assert.equal(result.discoveredPageCandidates[0]?.webClassification, 'SIGNAL_ONLY');
  assert.equal(result.extractedCandidates.some(({ provenance }) =>
    provenance.some(({ classification }) => classification === 'SIGNAL_ONLY')), false);
});

test('approved official structured evidence can verify through existing authorities', async () => {
  const result = verifyExtractedWebEvidence({
    inspections: [await inspectionFromHtml('valid-event.html')],
    timeWindows: [window], freshnessPolicy, discoveryIntents: ['live_music'],
    originalQuery: 'live music tonight', sourceRegistry, now: new Date(retrievedAt),
  });
  assert.equal(result.evidence[0]?.temporalConsistency.status, 'CONSISTENT');
  assert.equal(result.evidence[0]?.verificationStatus, 'VERIFIED');
  assert.equal(result.canonicalCandidates[0]?.eligibilityStatus, 'RECOMMENDATION_ELIGIBLE');
  assert.equal(result.evidence[0]?.candidate.provenance[0]?.publishedAt, '2030-08-06T00:00:00.000Z');
  assert.equal(result.evidence[0]?.candidate.startsAt, '2030-08-20T09:30:00.000Z');
});

test('authoritative cancellation remains hard invalid and cannot be resurrected', async () => {
  const result = verifyExtractedWebEvidence({
    inspections: [await inspectionFromHtml('cancelled-event.html')],
    timeWindows: [window], freshnessPolicy, discoveryIntents: ['live_music'],
    originalQuery: 'live music tonight', sourceRegistry, now: new Date(retrievedAt),
  });
  assert.equal(result.evidence[0]?.verificationStatus, 'CANCELLED');
  assert.equal(result.pageOutcomes[0]?.sourceVerificationStatus, 'CANCELLED');
  assert.equal(result.canonicalCandidates[0]?.eligibilityStatus, 'HARD_INVALID');
  assert.equal(isRecommendationEligible(result.canonicalCandidates[0]!), false);
});

test('conflicting source-level event times survive entity resolution and temporal consistency', async () => {
  const official = await inspectionFromHtml('conflict-official.html', 'official.example');
  const secondary = await inspectionFromHtml('conflict-secondary.html', 'secondary.example');
  const result = verifyExtractedWebEvidence({
    inspections: [secondary, official], timeWindows: [window], freshnessPolicy,
    discoveryIntents: ['live_music'], originalQuery: 'live music tonight',
    sourceRegistry, now: new Date(retrievedAt),
  });
  assert.equal(result.canonicalCandidates.length, 1);
  assert.equal(result.canonicalCandidates[0]?.startsAt, '2030-08-20T09:30:00.000Z');
  assert.equal(result.evidence[0]?.verificationStatus, 'CONFLICT');
  assert.deepEqual(new Set(result.evidence[0]?.temporalConsistency.conflictingStartTimes), new Set([
    '2030-08-20T09:30:00.000Z',
    '2030-08-20T10:30:00.000Z',
  ]));
});

test('name alone remains insufficient for entity resolution', async () => {
  const parsed = schemaOrgEventParser.parse(
    extractStructuredEventsFromHtml(await html('valid-event.html')).structuredEvents[0],
    { source: officialSource, sourceUrl: 'https://official.example/event', retrievedAt },
  )[0]!;
  const titleOnly = {
    ...parsed,
    activityId: 'title-only',
    latitude: undefined,
    longitude: undefined,
    address: undefined,
    venueName: undefined,
    startsAt: undefined,
    provenance: [{ ...parsed.provenance[0]!, externalId: undefined, url: undefined }],
  };
  const other = { ...titleOnly, activityId: 'other', provenance: [{
    ...parsed.provenance[0]!, sourceId: 'other-source', externalId: 'other-id', url: 'https://other.example/event',
  }] };
  assert.equal(entityResolution.compare(titleOnly, other).matches, false);
});

test('outside-window occurrence stays outside while old publication remains freshness evidence only', async () => {
  const result = verifyExtractedWebEvidence({
    inspections: [await inspectionFromHtml('outside-window-old-publication.html')],
    timeWindows: [window], freshnessPolicy, discoveryIntents: ['live_music'],
    originalQuery: 'live music tonight', sourceRegistry, now: new Date(retrievedAt),
  });
  assert.equal(result.evidence[0]?.verificationStatus, 'OUTSIDE_WINDOW');
  assert.equal(result.evidence[0]?.candidate.provenance[0]?.publishedAt, '2030-08-06T00:00:00.000Z');
  assert.equal(result.evidence[0]?.candidate.startsAt, '2030-08-21T09:30:00.000Z');
  assert.equal(result.evidence[0]?.temporalConsistency.eventStartsAt, '2030-08-21T09:30:00.000Z');
});

test('client contract cannot choose upstream URLs and never receives raw HTML', async () => {
  const [edge, gateway] = await Promise.all([
    readFile(resolve('supabase/functions/discover-web/index.ts'), 'utf8'),
    readFile(resolve('src/features/discovery/searchIntelligence/supabaseWebSearchGateway.ts'), 'utf8'),
  ]);
  assert.match(edge, /const eligibleLeads = result\.leads/);
  assert.match(edge, /inspectBraveWebLeads\(selectApprovedWebLeadsForInspection\(eligibleLeads, approvedSources\)\)/);
  assert.doesNotMatch(edge, /appendApprovedSourceScope|filterApprovedWebLeads/);
  assert.match(gateway, /inspectionMode: 'STRUCTURED_EVENT_EVIDENCE'/);
  assert.doesNotMatch(gateway, /inspectionUrls|upstreamUrl|rawHtml|responseBody/);
  assert.doesNotMatch(edge, /body\.url|body\.urls|request\.headers\.get\(['"]Cookie/);
  const inspected = await inspectWebSource(new URL('https://events.example/item'), {
    resolveDns: publicDns,
    fetcher: async () => htmlResponse(await html('valid-event.html')),
  });
  assert.equal('html' in inspected, false);
  assert.equal('body' in inspected, false);
});

test('web evidence remains transient and isolated from normal recommendation paths', async () => {
  const [doScreen, aroundMe, surprise, moderation, evidenceSource] = await Promise.all([
    readFile(resolve('app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve('app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve('src/features/discovery/surpriseDiscovery.ts'), 'utf8'),
    readFile(resolve('src/features/recommendations/suppressionService.ts'), 'utf8'),
    readFile(resolve('src/features/discovery/searchIntelligence/webEvidenceVerification.ts'), 'utf8'),
  ]);
  [doScreen, aroundMe, surprise, moderation].forEach((source) => {
    assert.doesNotMatch(source, /webEvidenceVerification|inspectStructuredEvents|WebStructuredSourceInspection/);
  });
  assert.doesNotMatch(evidenceSource, /AsyncStorage|\.from\(|insert\(|upsert\(|persist|analytics\./i);
});
