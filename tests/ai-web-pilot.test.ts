import assert from 'node:assert/strict';
import test from 'node:test';

import { AI_WEB_PILOT_LIMITS, runAiWebPilot, type PilotExtractor } from '../supabase/functions/_shared/aiWebPilot';
import { validateBraveWebSearchRequest, type BraveWebSearchRequest } from '../supabase/functions/_shared/braveWebSearch';
import { inspectBraveWebLeads } from '../supabase/functions/_shared/webSourceInspection';
import { findActivityCandidate } from '../src/features/discovery/activityCandidate';
import type { DiscoveryContext } from '../src/features/discovery/context';
import { captureFinalistIdentitySnapshot, createEnvironmentalFinalRecommendationValidator } from '../src/features/discovery/finalValidation';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import { createDefaultDiscoveryFilters } from '../src/features/discovery/options';
import { multiSourceDiscoveryPipeline } from '../src/features/discovery/multiSourcePipeline';
import {
  acquireClassifiedWebEvidence, isAiWebPilotSearch,
} from '../src/features/discovery/searchIntelligence/approvedWebEvidenceAcquisition';
import { SupabaseWebSearchGateway } from '../src/features/discovery/searchIntelligence/supabaseWebSearchGateway';
import { makeRecommendation } from '../src/features/recommendations/engine';
import { createEligibilityContextFromRecommendation } from '../src/features/recommendations/engine/filters';
import type { RecommendationContext } from '../src/features/recommendations/engine/types';
import { buildResultControlledPool } from '../src/features/recommendations/resultControls';

const context: DiscoveryContext = {
  query: ' ',
  searchMode: 'EMPTY_SURPRISE',
  temporalMode: 'FUTURE',
  timeZone: 'Australia/Adelaide',
  requestedDateTime: '2030-01-15T22:30:00.000Z', // Jan 16, 09:00 in Adelaide
  locationMode: 'DESTINATION',
  locationLabel: 'Adelaide, South Australia, Australia',
  searchCenter: { latitude: -34.9285, longitude: 138.6007, source: 'destination' },
  coarseLocality: { localityLabel: 'Adelaide', countryCode: 'AU', regionLabel: 'South Australia' },
  filters: null,
};
const decisionClock = new Date('2030-01-14T21:30:00.000Z');
const activityUrl = 'https://cityofadelaide.com.au/museum-tour';
const eventUrl = 'https://adelaidefestivalcentre.com.au/recital';

const structured = (name: string, url: string) => ({
  '@context': 'https://schema.org',
  '@type': 'Event',
  '@id': url,
  name,
  startDate: '2030-01-16T09:20:00+10:30',
  endDate: '2030-01-16T10:00:00+10:30',
  eventStatus: 'https://schema.org/EventScheduled',
  location: {
    name: name === 'Museum tour' ? 'City Museum' : 'City Theatre',
    address: { streetAddress: '1 King William Street', addressLocality: 'Adelaide', addressCountry: 'AU' },
    geo: { latitude: -34.9285, longitude: 138.6007 },
  },
  offers: { availability: 'https://schema.org/InStock', price: 0, priceCurrency: 'AUD' },
});
const activity = structured('Museum tour', activityUrl);
const event = structured('Morning recital', eventUrl);

const replay = (
  pages: Readonly<Record<string, readonly unknown[]>>,
  discoveryContext = context,
  modelOutput?: PilotExtractor,
) => {
  const queries: BraveWebSearchRequest[] = [];
  const calls: string[] = [];
  const windows: BraveWebSearchRequest['timeWindow'][] = [];
  let usage: Awaited<ReturnType<typeof runAiWebPilot>>['diagnostics'] | undefined;
  const gateway = new SupabaseWebSearchGateway({
    context: discoveryContext,
    invoke: async (_name, { body }) => {
      const { inspectionMode, ...searchBody } = body;
      calls.push(String(inspectionMode));
      const request = validateBraveWebSearchRequest(searchBody);
      assert.ok(request.ok);
      windows.push(request.value.timeWindow);
      if (inspectionMode !== 'AI_WEB_PILOT') {
        // In the paired replay, the existing dated event search misses the two fixture pages.
        return { data: { leads: [], inspections: [], health: 'HEALTHY' }, error: null };
      }
      const data = await runAiWebPilot(request.value, {
        search: async (options) => {
          queries.push(options);
          const url = options.query.includes('workshops') ? activityUrl : eventUrl;
          return {
            ok: true,
            leads: pages[url] ? [{
              kind: 'DISCOVERY_LEAD', url, title: 'Fixture page', snippet: '',
              sourceDomain: new URL(url).hostname, retrievedAt: decisionClock.toISOString(),
            }] : [],
            diagnostics: {
              rawResultCount: 1, acceptedResultCount: 1, rejectedUnsafeUrlCount: 0,
              countryCodePresent: true, marketCountryUnavailable: false,
            },
          };
        },
        inspect: (leads, dependencies) => inspectBraveWebLeads(leads, {
          ...dependencies,
          resolveDns: async () => ['93.184.216.34'],
          now: () => decisionClock,
          fetcher: async (url) => new Response(
            `<script type="application/ld+json">${JSON.stringify(pages[String(url)])}</script>`,
            { headers: { 'Content-Type': 'text/html' } },
          ),
        }),
        extract: modelOutput ?? (async ({ evidenceJson, maxInputTokens, maxOutputTokens }) => {
          assert.ok(Buffer.byteLength(evidenceJson) <= AI_WEB_PILOT_LIMITS.inputBytes);
          assert.equal(maxInputTokens, AI_WEB_PILOT_LIMITS.inputTokens);
          assert.equal(maxOutputTokens, AI_WEB_PILOT_LIMITS.outputTokens);
          const { records } = JSON.parse(evidenceJson) as {
            records: { sourceUrl: string; pageIndex: number; recordIndex: number }[];
          };
          return {
            output: JSON.stringify(records.map(({ sourceUrl, pageIndex, recordIndex }) => ({
              sourceUrl, pageIndex, recordIndex, kind: sourceUrl === activityUrl ? 'ACTIVITY' : 'EVENT',
            }))),
            inputTokens: 420, outputTokens: 60,
          };
        }),
      });
      usage = data.diagnostics;
      return { data, error: null };
    },
  });
  return { queries, calls, windows, usage: () => usage, gateway };
};

const recommend = async (
  result: Awaited<ReturnType<typeof acquireClassifiedWebEvidence>>,
  precip: 'none' | 'rain' = 'none',
  activeContext = context,
  now = decisionClock,
) => {
  const recommendationContext: RecommendationContext = {
    discoveryContext: activeContext,
    discoveryIntent: createDiscoveryIntent('', createDefaultDiscoveryFilters(now)),
    partySize: 'any',
    interests: [],
    requestedDateTime: activeContext.requestedDateTime,
    timeZone: activeContext.timeZone,
    timeMode: activeContext.temporalMode,
    maximumDistanceKm: 5,
    availableMinutes: 120,
    rejectedPlaceIds: [],
    recentRecommendations: [],
    evidenceObservedAt: now.toISOString(),
  };
  const environment = {
    observedAt: activeContext.requestedDateTime, retrievedAt: now.toISOString(), precipitation: precip,
    precipitationMillimetres: precip === 'rain' ? 2 : 0, severeWeather: false,
    provider: 'open-meteo-customer', legalUsageStatus: 'APPROVED' as const,
  };
  const controlled = buildResultControlledPool(
    result.recommendationCandidates,
    createEligibilityContextFromRecommendation(recommendationContext, now),
    { evidenceFor: (candidate) => ({
      activityCandidate: findActivityCandidate(result.canonicalCandidates, candidate),
      environmentalContext: environment,
      environmentalAssessmentRequired: true,
    }) },
  );
  const selected = makeRecommendation(controlled.eligibleCandidates, recommendationContext, () => 0, undefined, now);
  if (!selected) return [];
  const finalist = findActivityCandidate(result.canonicalCandidates, selected.place);
  assert.ok(finalist);
  const identity = captureFinalistIdentitySnapshot(finalist);
  assert.ok(identity.valid);
  const validation = await multiSourceDiscoveryPipeline.finalValidate(
    finalist, activeContext, createEnvironmentalFinalRecommendationValidator(environment), identity.snapshot, now,
  );
  return validation.valid ? [selected] : [];
};

test('only flagged blank Explore searches enter the pilot', () => {
  assert.equal(isAiWebPilotSearch('', false), false);
  assert.equal(isAiWebPilotSearch('  ', true), true);
  assert.equal(isAiWebPilotSearch('What is there to do?', true), false);
  assert.equal(isAiWebPilotSearch('coffee', true), false);
});

test('a future destination-local blank search retrieves both tracks and validates one recommendation', async (t) => {
  const run = replay({ [activityUrl]: [activity], [eventUrl]: [event] });
  const result = await acquireClassifiedWebEvidence(context, decisionClock, run.gateway, 'AI_WEB_PILOT');
  assert.deepEqual(run.calls, ['AI_WEB_PILOT']);
  assert.equal(run.queries.length, AI_WEB_PILOT_LIMITS.searchCalls);
  assert.match(run.queries[0]?.query ?? '', /Adelaide.*activities.*2030-01-16 09:00 Australia\/Adelaide/);
  assert.match(run.queries[1]?.query ?? '', /Adelaide.*events.*2030-01-16 09:00 Australia\/Adelaide/);
  assert.ok(run.queries.every(({ maxResults }) => maxResults === 4));
  assert.deepEqual(result.recommendationCandidates.map(({ category }) => category), ['Scheduled activity', 'Event']);
  assert.ok(result.canonicalCandidates.every((candidate) =>
    candidate.provenance[0]?.url && candidate.provenance[0]?.fieldsSupported.includes('availability')));
  const pilot = await recommend(result);
  const baseline = await recommend(await acquireClassifiedWebEvidence(context, decisionClock, run.gateway));
  assert.equal(pilot.length, 1);
  assert.equal(baseline.length, 0);
  assert.equal((await recommend(result, 'rain')).length, 0);
  assert.deepEqual(run.usage(), {
    pilotSearchCalls: 2, inspectionAttemptedCount: 2, pilotModelCalls: 1, pilotInputTokens: 420, pilotOutputTokens: 60,
  });
  const additionalVerified = pilot.length - baseline.length;
  t.diagnostic(`Paired fixture replay: ${additionalVerified} additional verified reveal, $0 billed, $0 fixture spend per additional reveal.`);
});

test('a blank search for now still validates one upcoming recommendation', async () => {
  const immediate: DiscoveryContext = { ...context, temporalMode: 'NOW', requestedDateTime: decisionClock.toISOString() };
  const run = replay({
    [activityUrl]: [{
      ...activity, startDate: '2030-01-15T08:20:00+10:30', endDate: '2030-01-15T09:00:00+10:30',
    }],
  }, immediate);
  const result = await acquireClassifiedWebEvidence(immediate, decisionClock, run.gateway, 'AI_WEB_PILOT');
  assert.equal((await recommend(result, 'none', immediate)).length, 1);
});

test('conflicting hours, missing stock, closed sessions and unsupported model citations are withheld', async () => {
  const run = replay({
    [activityUrl]: [activity, { ...activity, endDate: '2030-01-16T10:30:00+10:30' }],
    [eventUrl]: [{ ...event, offers: { availability: 'SoldOut' } }],
  }, context, async () => ({
    output: JSON.stringify([
      { sourceUrl: activityUrl, pageIndex: 0, recordIndex: 0, kind: 'ACTIVITY' },
      { sourceUrl: eventUrl, pageIndex: 1, recordIndex: 0, kind: 'EVENT' },
      { sourceUrl: 'https://unretrieved.example/', pageIndex: 0, recordIndex: 0, kind: 'EVENT' },
    ]),
    inputTokens: 400, outputTokens: 60,
  }));
  const result = await acquireClassifiedWebEvidence(context, decisionClock, run.gateway, 'AI_WEB_PILOT');
  assert.deepEqual(await recommend(result), []);
  for (const invalid of [
    { ...event, eventStatus: 'EventCancelled' },
    { ...event, offers: {} },
    { ...event, startDate: '2030-01-16T09:20:00' },
    { ...event, startDate: '2030-01-16T07:20:00+10:30' },
    { ...event, location: { ...event.location, address: { addressLocality: 'Sydney', addressCountry: 'AU' } } },
  ]) {
    const invalidRun = replay({ [eventUrl]: [invalid] });
    assert.deepEqual(
      (await acquireClassifiedWebEvidence(context, decisionClock, invalidRun.gateway, 'AI_WEB_PILOT')).canonicalCandidates,
      [],
    );
  }
});

test('another destination time zone stays intact and unapproved markets incur no calls', async () => {
  const tokyo: DiscoveryContext = {
    ...context, timeZone: 'Asia/Tokyo', requestedDateTime: '2030-01-15T15:30:00.000Z',
    locationLabel: 'Tokyo, Japan', coarseLocality: { localityLabel: 'Tokyo', countryCode: 'JP' },
  };
  const run = replay({}, tokyo);
  const result = await acquireClassifiedWebEvidence(tokyo, decisionClock, run.gateway, 'AI_WEB_PILOT');
  assert.equal(result.recommendationCandidates.length, 0);
  assert.deepEqual(run.calls, ['AI_WEB_PILOT']);
  assert.equal(run.windows[0]?.timeZone, 'Asia/Tokyo');
  assert.equal(run.windows[0]?.dateKey, '2030-01-16');
  assert.equal(run.windows[0]?.startsAt, tokyo.requestedDateTime);
  assert.equal(run.usage()?.pilotSearchCalls, 0);
  assert.equal(run.usage()?.pilotModelCalls, 0);
});

test('extractor output over the budget cannot enter the recommendation pool', async () => {
  const run = replay({ [activityUrl]: [activity] }, context, async () => ({
    output: JSON.stringify([{ sourceUrl: activityUrl, pageIndex: 0, recordIndex: 0, kind: 'ACTIVITY' }]),
    inputTokens: AI_WEB_PILOT_LIMITS.inputTokens + 1, outputTokens: 40,
  }));
  const result = await acquireClassifiedWebEvidence(context, decisionClock, run.gateway, 'AI_WEB_PILOT');
  assert.deepEqual(result.recommendationCandidates, []);
  assert.equal(run.usage()?.pilotModelCalls, 1);
  assert.equal(run.usage()?.pilotInputTokens, null);
});
