import assert from 'node:assert/strict';
import test from 'node:test';

import {
  APPROVED_STRUCTURED_WEB_SOURCES,
  appendApprovedSourceScope,
  approvedWebSourcesForLocality,
  filterApprovedWebLeads,
  selectApprovedWebLeadsForInspection,
  retainApprovedEditorialDescriptions,
} from '../supabase/functions/_shared/approvedWebSources';
import {
  approvedStructuredWebSourcesFor,
  mvpSourceRegistry,
} from '../src/features/discovery/sourceRegistry';
import { acquireApprovedWebEvidence } from '../src/features/discovery/searchIntelligence/approvedWebEvidenceAcquisition';
import { getCandidateResultCopy } from '../src/features/recommendations/candidateDescription';
import type { WebEvidenceInspectionGateway } from '../src/features/discovery/searchIntelligence/webSearchGateway';
import type { DiscoveryContext } from '../src/features/discovery/context';

const context: DiscoveryContext = {
  locationMode: 'DESTINATION',
  searchCenter: { latitude: -34.9285, longitude: 138.6007, source: 'destination' },
  locationLabel: 'Adelaide, South Australia, Australia',
  coarseLocality: {
    localityLabel: 'Adelaide',
    regionLabel: 'South Australia',
    countryLabel: 'Australia',
    countryCode: 'AU',
  },
  timeZone: 'Australia/Adelaide',
  temporalMode: 'NOW',
  requestedDateTime: '2030-08-20T10:00:00.000Z',
  query: 'events tonight',
  searchMode: 'TYPED_INTENT',
  filters: null,
};

test('client and server source registries select the same approved Adelaide domains', () => {
  const client = approvedStructuredWebSourcesFor(mvpSourceRegistry, {
    countryCode: 'AU', region: 'South Australia', city: 'Adelaide',
  });
  const server = approvedWebSourcesForLocality(context.coarseLocality!);
  assert.deepEqual(
    new Set(client.map(({ id, domain }) => `${id}:${domain}`)),
    new Set(server.map(({ id, domain }) => `${id}:${domain}`)),
  );
  assert.equal(approvedStructuredWebSourcesFor(mvpSourceRegistry, {}).length, 0);
  assert.equal(approvedWebSourcesForLocality({ localityLabel: 'London', countryCode: 'GB' }).length, 0);
});

test('server source scope retains approved subdomains and rejects unrelated results', () => {
  const sources = approvedWebSourcesForLocality(context.coarseLocality!);
  const query = appendApprovedSourceScope('events tonight', sources);
  assert.match(query, /^\(site:/);
  assert.equal(query.includes('cityofadelaide.com.au'), true);
  const leads = filterApprovedWebLeads([
    {
      kind: 'DISCOVERY_LEAD', title: 'Official', url: 'https://events.cityofadelaide.com.au/item',
      snippet: '', sourceDomain: 'events.cityofadelaide.com.au', retrievedAt: context.requestedDateTime,
    },
    {
      kind: 'DISCOVERY_LEAD', title: 'Unknown', url: 'https://unknown.example/item',
      snippet: '', sourceDomain: 'unknown.example', retrievedAt: context.requestedDateTime,
    },
  ], sources);
  assert.deepEqual(leads.map(({ title }) => title), ['Official']);
  assert.equal(APPROVED_STRUCTURED_WEB_SOURCES.length, 3);
});

test('bounded inspection reserves the first page from each in-scope approved source', () => {
  const leads = [
    ['Unknown one', 'unknown.example'],
    ['Adelaide one', 'cityofadelaide.com.au'],
    ['Unknown two', 'another.example'],
    ['Adelaide two', 'events.cityofadelaide.com.au'],
    ['Festival Centre', 'adelaidefestivalcentre.com.au'],
  ].map(([title, domain]) => ({
    kind: 'DISCOVERY_LEAD' as const,
    title: title!,
    url: `https://${domain}/event`,
    snippet: '',
    sourceDomain: domain!,
    retrievedAt: context.requestedDateTime,
  }));
  const reordered = selectApprovedWebLeadsForInspection(
    leads,
    approvedWebSourcesForLocality(context.coarseLocality!),
  );
  assert.deepEqual(reordered.map(({ title }) => title), [
    'Adelaide one', 'Festival Centre', 'Adelaide two',
  ]);
  assert.deepEqual(selectApprovedWebLeadsForInspection(leads, []), []);
  assert.deepEqual(leads[0]?.title, 'Unknown one');
});

test('only locality-approved official pages may return structured editorial descriptions', () => {
  const sources = approvedWebSourcesForLocality(context.coarseLocality!);
  const inspections = [
    { sourceDomain: 'cityofadelaide.com.au', sourceUrl: 'https://cityofadelaide.com.au/event', status: 'INSPECTED' as const,
      retrievedAt: context.requestedDateTime, latencyMs: 1,
      structuredEvents: [{ '@type': 'Event' as const, name: 'Approved', description: 'Official event detail.' }],
      diagnostics: { jsonLdBlockCount: 1, parseFailureCount: 0, redirectCount: 0, bytesRead: 100 } },
    { sourceDomain: 'unknown.example', sourceUrl: 'https://unknown.example/event', status: 'INSPECTED' as const,
      retrievedAt: context.requestedDateTime, latencyMs: 1,
      structuredEvents: [{ '@type': 'Event' as const, name: 'Unknown', description: 'Unreviewed promotional copy.' }],
      diagnostics: { jsonLdBlockCount: 1, parseFailureCount: 0, redirectCount: 0, bytesRead: 100 } },
  ];
  const safe = retainApprovedEditorialDescriptions(inspections, sources);
  assert.equal(safe[0]?.structuredEvents[0]?.description, 'Official event detail.');
  assert.equal(safe[1]?.structuredEvents[0]?.description, undefined);
  assert.equal(retainApprovedEditorialDescriptions(inspections, [])[0]?.structuredEvents[0]?.description, undefined);
});

test('one bounded inspection can produce a verified official event with provenance', async () => {
  let calls = 0;
  const gateway: WebEvidenceInspectionGateway = {
    id: 'test-approved-web',
    async search() {
      throw new Error('Raw lead search must not be used by recommendation acquisition.');
    },
    async inspectStructuredEvents() {
      calls += 1;
      return {
        status: 'SUCCESS',
        latencyMs: 10,
        leads: [{
          kind: 'DISCOVERY_LEAD',
          title: 'Night concert',
          url: 'https://cityofadelaide.com.au/event/night-concert',
          snippet: 'Discovery only',
          sourceDomain: 'cityofadelaide.com.au',
          retrievedAt: context.requestedDateTime,
        }],
        inspections: [{
          sourceDomain: 'cityofadelaide.com.au',
          sourceUrl: 'https://cityofadelaide.com.au/event/night-concert',
          status: 'INSPECTED',
          retrievedAt: context.requestedDateTime,
          latencyMs: 8,
          structuredEvents: [{
            '@context': 'https://schema.org',
            '@type': 'Event',
            '@id': 'night-concert-2030',
            name: 'Night concert',
            description: 'Local musicians fill Town Hall with new songs. Hear an evening set from emerging Adelaide artists.',
            startDate: '2030-08-20T20:30:00+09:30',
            endDate: '2030-08-20T22:00:00+09:30',
            eventStatus: 'https://schema.org/EventScheduled',
            location: {
              '@type': 'Place',
              name: 'Town Hall',
              address: { addressLocality: 'Adelaide', addressCountry: 'AU' },
              geo: { latitude: -34.925, longitude: 138.599 },
            },
          }],
          diagnostics: { jsonLdBlockCount: 1, parseFailureCount: 0, redirectCount: 0, bytesRead: 2_000 },
        }],
        inspectionDiagnostics: {
          attemptedCount: 1, successCount: 1, structuredEventCount: 1, parseFailureCount: 0, latencyMs: 8,
        },
      };
    },
  };
  const result = await acquireApprovedWebEvidence(context, new Date(context.requestedDateTime), gateway);
  assert.equal(calls, 1);
  assert.equal(result.recommendationCandidates.length, 1);
  assert.equal(result.canonicalCandidates[0]?.provenance[0]?.sourceId, 'city-of-adelaide-events');
  assert.equal(result.recommendationCandidates[0]?.provider, 'official_web');
  assert.equal(
    getCandidateResultCopy(result.recommendationCandidates[0]!).subheading,
    'Local musicians fill Town Hall with new songs.',
  );
  assert.equal(result.diagnostics.inspectedSourceCount, 1);
});

test('an unregistered market performs one bounded discovery and keeps unknown pages discovery-only', async () => {
  let calls = 0;
  const gateway: WebEvidenceInspectionGateway = {
    id: 'bounded-global-discovery',
    async search() { calls += 1; throw new Error('unexpected'); },
    async inspectStructuredEvents() {
      calls += 1;
      return {
        status: 'SUCCESS',
        latencyMs: 5,
        leads: [{
          kind: 'DISCOVERY_LEAD',
          title: 'A possible London activity',
          url: 'https://unknown.example/london-activity',
          snippet: 'Search discovery only.',
          sourceDomain: 'unknown.example',
          retrievedAt: context.requestedDateTime,
        }],
        inspections: [],
        inspectionDiagnostics: {
          attemptedCount: 0, successCount: 0, structuredEventCount: 0, parseFailureCount: 0, latencyMs: 0,
        },
      };
    },
  };
  const result = await acquireApprovedWebEvidence({
    ...context,
    locationLabel: 'London, United Kingdom',
    coarseLocality: { localityLabel: 'London', regionLabel: 'England', countryCode: 'GB' },
  }, new Date(context.requestedDateTime), gateway);
  assert.equal(calls, 1);
  assert.equal(result.diagnostics.status, 'SUCCESS');
  assert.equal(result.discoveredPageCandidates.length, 1);
  assert.equal(result.discoveredPageCandidates[0]?.webClassification, 'DISCOVERY_ONLY');
  assert.equal(result.discoveredPageCandidates[0]?.eligibilityStatus, 'DISCOVERY_ONLY');
  assert.equal(result.diagnostics.pageClassificationCounts.DISCOVERY_ONLY, 1);
  assert.deepEqual(result.recommendationCandidates, []);
});

test('a registered Adelaide page cannot verify an event for an out-of-market search', async () => {
  const gateway: WebEvidenceInspectionGateway = {
    id: 'out-of-market-official-page',
    async search() { throw new Error('Raw lead search must not be used.'); },
    async inspectStructuredEvents() {
      return {
        status: 'SUCCESS', latencyMs: 1, leads: [{
          kind: 'DISCOVERY_LEAD', title: 'Night concert',
          url: 'https://cityofadelaide.com.au/event/night-concert', snippet: '',
          sourceDomain: 'cityofadelaide.com.au', retrievedAt: context.requestedDateTime,
        }],
        inspections: [{
          sourceDomain: 'cityofadelaide.com.au',
          sourceUrl: 'https://cityofadelaide.com.au/event/night-concert',
          status: 'INSPECTED', retrievedAt: context.requestedDateTime, latencyMs: 1,
          structuredEvents: [{
            '@type': 'Event', name: 'Night concert', startDate: '2030-08-20T20:30:00+09:30',
            location: { name: 'Town Hall', geo: { latitude: -34.925, longitude: 138.599 } },
          }],
          diagnostics: { jsonLdBlockCount: 1, parseFailureCount: 0, redirectCount: 0, bytesRead: 1_000 },
        }],
        inspectionDiagnostics: {
          attemptedCount: 1, successCount: 1, structuredEventCount: 1,
          parseFailureCount: 0, latencyMs: 1,
        },
      };
    },
  };
  const result = await acquireApprovedWebEvidence({
    ...context,
    locationLabel: 'London, United Kingdom',
    coarseLocality: { localityLabel: 'London', regionLabel: 'England', countryCode: 'GB' },
    timeZone: 'Europe/London',
  }, new Date(context.requestedDateTime), gateway);
  assert.deepEqual(result.recommendationCandidates, []);
  assert.equal(result.diagnostics.verifiedEventCount, 0);
  assert.equal(result.diagnostics.pageClassificationCounts.DISCOVERY_ONLY, 1);
});

test('blank and open-ended SponSays use one contextual event-question web evidence plan', async () => {
  const planned: { query: string; intent: string; dateKey: string }[] = [];
  const gateway: WebEvidenceInspectionGateway = {
    id: 'blank-open-ended-parity',
    async search() { throw new Error('Raw lead search must not be used.'); },
    async inspectStructuredEvents(query) {
      planned.push({ query: query.query, intent: query.intent, dateKey: query.timeWindow.dateKey });
      return {
        status: 'DISABLED', latencyMs: 0, leads: [], inspections: [],
        inspectionDiagnostics: {
          attemptedCount: 0, successCount: 0, structuredEventCount: 0, parseFailureCount: 0, latencyMs: 0,
        },
      };
    },
  };
  const blank: DiscoveryContext = { ...context, query: '', searchMode: 'EMPTY_SURPRISE' };
  const explicit: DiscoveryContext = { ...context, query: 'What is there to do?', searchMode: 'TYPED_INTENT' };
  const at = new Date(context.requestedDateTime);
  const blankResult = await acquireApprovedWebEvidence(blank, at, gateway);
  const explicitResult = await acquireApprovedWebEvidence(explicit, at, gateway);
  assert.equal(planned.length, 2);
  assert.deepEqual(planned[0], planned[1]);
  assert.match(planned[0]!.query, /What events are happening in Adelaide/);
  assert.match(planned[0]!.query, /2030-08-20/);
  assert.equal(planned[0]!.intent, 'whats_on');
  assert.equal(blank.query, '');
  assert.equal(blankResult.diagnostics.status, 'DISABLED');
  assert.equal(explicitResult.diagnostics.status, 'DISABLED');
});
