import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { normalizeDiscoveryCandidate, type ActivityCandidate } from '../src/features/discovery/activityCandidate';
import type { DiscoveryContext } from '../src/features/discovery/context';
import { createEntityResolution } from '../src/features/discovery/entityResolution';
import type { SourceAuthority, SourceDefinition } from '../src/features/discovery/sourceRegistry';
import { schemaOrgEventParser } from '../src/features/discovery/structuredEvent';
import type { EventCandidate } from '../src/types/place';
import {
  MockWebSearchGateway,
  DisabledWebSearchGateway,
  SEARCH_BUDGETS,
  calculateSearchConfidence,
  candidateNeedsCurrentStateVerification,
  classifySearchIntents,
  createResolvedSearchRequest,
  createSearchPlan,
  createSearchPlanDebugSummary,
  orchestrateSearch,
  planSearchRecovery,
  resolveFreshnessPolicy,
  resolveTemporalRequest,
  shouldStopSearching,
  validateTemporalConsistency,
  type LocalExperienceSignals,
  type ResolvedTimeWindow,
  type WebSearchLead,
} from '../src/features/discovery/searchIntelligence';

const directory = dirname(fileURLToPath(import.meta.url));
const now = new Date('2030-08-20T02:30:00.000Z'); // Tuesday 12:00 in Adelaide, 12:30 in Melbourne.

const context = (overrides: Partial<DiscoveryContext> = {}): DiscoveryContext => ({
  locationMode: 'DESTINATION',
  searchCenter: { latitude: -37.8136, longitude: 144.9631, source: 'destination' },
  locationLabel: 'Melbourne, Australia',
  placeId: 'melbourne',
  timeZone: 'Australia/Melbourne',
  temporalMode: 'NOW',
  requestedDateTime: now.toISOString(),
  query: '',
  searchMode: 'TYPED_INTENT',
  filters: null,
  ...overrides,
});

const activity = (overrides: Partial<ActivityCandidate> = {}): ActivityCandidate => ({
  kind: 'EVENT', title: 'Test event', subcategories: [], tags: [],
  provenance: [{
    sourceId: 'official', sourceType: 'STRUCTURED_EVENTS', sourceName: 'Official', authority: 'OFFICIAL_ORGANIZER',
    retrievedAt: now.toISOString(), confidence: 0.95, fieldsSupported: ['startTime'],
  }],
  fieldConfidence: {}, freshness: { retrievedAt: now.toISOString() }, scarcity: 'ONE_OFF',
  verificationStatus: 'VERIFIED', eligibilityStatus: 'RECOMMENDATION_ELIGIBLE', legalUsageStatus: 'APPROVED',
  ...overrides,
});

test('Adelaide NOW resolves an absolute window in the active destination timezone', () => {
  const adelaide = context({ timeZone: 'Australia/Adelaide', locationLabel: 'Adelaide, Australia' });
  const result = resolveTemporalRequest('open right now', adelaide, now);
  assert.equal(result.precedence, 'QUERY_TIME');
  assert.equal(result.resolvedTimeWindows[0]?.startsAt, now.toISOString());
  assert.equal(result.resolvedTimeWindows[0]?.timeZone, 'Australia/Adelaide');
});

test('Melbourne Tuesday to Thursday produces three separate destination-timezone windows', () => {
  const result = resolveTemporalRequest('live music Tuesday to Thursday', context(), now);
  assert.equal(result.precedence, 'QUERY_TIME');
  assert.equal(result.resolvedTimeWindows.length, 3);
  assert.deepEqual(result.resolvedTimeWindows.map(({ dateKey }) => dateKey), ['2030-08-27', '2030-08-28', '2030-08-29']);
  assert.ok(result.resolvedTimeWindows.every(({ timeZone }) => timeZone === 'Australia/Melbourne'));
});

test('tonight is resolved deterministically to a local evening window', () => {
  const window = resolveTemporalRequest('live music tonight', context(), now).resolvedTimeWindows[0]!;
  assert.equal(window.dateKey, '2030-08-20');
  assert.equal(window.startsAt, '2030-08-20T08:00:00.000Z');
  assert.equal(window.endsAt, '2030-08-20T13:59:00.000Z');
});

test('remaining-day expressions clamp to the current destination-local instant', () => {
  const late = new Date('2030-08-20T12:30:00.000Z'); // 22:30 Melbourne.
  const tonight = resolveTemporalRequest('live music tonight', context(), late).resolvedTimeWindows[0]!;
  assert.equal(tonight.startsAt, late.toISOString());
  assert.equal(tonight.endsAt, '2030-08-20T13:59:00.000Z');

  const fourPm = new Date('2030-08-20T06:00:00.000Z');
  const today = resolveTemporalRequest('things to do today', context(), fourPm).resolvedTimeWindows[0]!;
  const afternoon = resolveTemporalRequest('this afternoon', context(), fourPm).resolvedTimeWindows[0]!;
  assert.equal(today.startsAt, fourPm.toISOString());
  assert.equal(afternoon.startsAt, fourPm.toISOString());
});

test('this weekend retains only the destination-local weekend days still available', () => {
  const saturday = new Date('2030-08-24T02:00:00.000Z'); // Saturday noon Melbourne.
  const sunday = new Date('2030-08-25T02:00:00.000Z'); // Sunday noon Melbourne.
  assert.deepEqual(
    resolveTemporalRequest('this weekend', context(), saturday).resolvedTimeWindows.map(({ dateKey }) => dateKey),
    ['2030-08-24', '2030-08-25'],
  );
  const sundayResult = resolveTemporalRequest('this weekend', context(), sunday);
  assert.deepEqual(sundayResult.resolvedTimeWindows.map(({ dateKey }) => dateKey), ['2030-08-25']);
  assert.equal(sundayResult.resolvedTimeWindows[0]?.startsAt, sunday.toISOString());
});

test('already-passed expressions are observable and cannot produce invalid searches', () => {
  const late = new Date('2030-08-20T12:30:00.000Z'); // 22:30 Melbourne.
  const resolution = resolveTemporalRequest('before 10pm', context(), late);
  assert.equal(resolution.issue, 'WINDOW_ALREADY_PASSED');
  assert.deepEqual(resolution.resolvedTimeWindows, []);
  const plan = createSearchPlan(createResolvedSearchRequest('before 10pm', context(), 'NORMAL', late));
  assert.deepEqual(plan.plannedQueries, []);
});

test('the temporal resolver never emits a startsAt after endsAt window', () => {
  const late = new Date('2030-08-20T12:30:00.000Z');
  ['today', 'tonight', 'this afternoon', 'this evening', 'after dinner', 'before 10pm', 'this weekend']
    .flatMap((query) => resolveTemporalRequest(query, context(), late).resolvedTimeWindows)
    .forEach((window) => assert.ok(Date.parse(window.startsAt) <= Date.parse(window.endsAt)));
});

test('all requested natural-language time phrases resolve deterministically', () => {
  const cases: readonly [string, number, string][] = [
    ['today', 1, '2030-08-20'],
    ['tomorrow', 1, '2030-08-21'],
    ['this afternoon', 1, '2030-08-20'],
    ['this evening', 1, '2030-08-20'],
    ['next Tuesday', 1, '2030-08-27'],
    ['this weekend', 2, '2030-08-24'],
    ['after dinner', 1, '2030-08-20'],
    ['before 10pm', 1, '2030-08-20'],
    ['next two hours', 1, '2030-08-20'],
  ];
  cases.forEach(([query, count, firstDate]) => {
    const result = resolveTemporalRequest(query, context(), now);
    assert.equal(result.precedence, 'QUERY_TIME', query);
    assert.equal(result.resolvedTimeWindows.length, count, query);
    assert.equal(result.resolvedTimeWindows[0]?.dateKey, firstDate, query);
  });
});

test('an explicit filter and incompatible query time produce an observable conflict', () => {
  const future = context({ temporalMode: 'FUTURE', requestedDateTime: '2030-08-22T09:00:00.000Z' });
  const result = resolveTemporalRequest('things to do tonight', future, now);
  assert.equal(result.precedence, 'CONFLICT');
  assert.ok(result.conflict);
  assert.equal(result.resolvedTimeWindows[0]?.startsAt, future.requestedDateTime);
});

test('deterministic intent classification covers live music, local experiences, food and open discovery', () => {
  assert.deepEqual(classifySearchIntents('local live music and food tonight', context()), ['live_music', 'local_experience', 'food']);
  assert.deepEqual(classifySearchIntents('', context()), ['right_now', 'open_discovery']);
});

test('open-ended evidence planning retains the entered question and selected destination time', () => {
  const selected = context({ temporalMode: 'FUTURE', requestedDateTime: '2030-08-22T09:00:00.000Z' });
  const request = createResolvedSearchRequest('What is there to do?', selected, 'QUICK', now);
  const plan = createSearchPlan(request);
  assert.equal(request.originalQuery, 'What is there to do?');
  assert.equal(request.discoveryContext.searchCenter.source, 'destination');
  assert.equal(request.temporalPrecedence, 'FILTER_TIME');
  assert.equal(request.resolvedTimeWindows[0]?.startsAt, selected.requestedDateTime);
  assert.ok(request.discoveryIntents.includes('open_discovery'));
  assert.ok(plan.plannedQueries.every(({ query }) => query.includes('Melbourne, Australia')));
});

test('multi-day event planning emits date-scoped queries without copying coordinates', () => {
  const request = createResolvedSearchRequest('live music Tuesday to Thursday', context(), 'DEEP', now);
  const plan = createSearchPlan(request);
  assert.equal(new Set(plan.plannedQueries.map(({ timeWindow }) => timeWindow.dateKey)).size, 3);
  assert.ok(plan.plannedQueries.every(({ sourceClasses }) => sourceClasses.includes('EVENTS')));
  const debug = createSearchPlanDebugSummary(plan);
  assert.equal('latitude' in debug, false);
  assert.equal('longitude' in debug, false);
  plan.plannedQueries.forEach(({ query }) => {
    assert.doesNotMatch(query, /Tuesday to Thursday/i);
    assert.equal(query.match(/2030-08-(?:27|28|29)/g)?.length, 1);
  });
  assert.deepEqual(
    plan.plannedQueries.filter(({ id }) => id.endsWith('-1')).map(({ query }) => query),
    [
      'live music Melbourne, Australia 2030-08-27',
      'live music Melbourne, Australia 2030-08-28',
      'live music Melbourne, Australia 2030-08-29',
    ],
  );
});

test('date scoping removes weekend language without stripping night market intent', () => {
  const saturday = new Date('2030-08-24T02:00:00.000Z');
  const plan = createSearchPlan(createResolvedSearchRequest('night market this weekend', context(), 'DEEP', saturday));
  const primaryQueries = plan.plannedQueries.filter(({ id }) => id.endsWith('-1')).map(({ query }) => query);
  assert.equal(primaryQueries.length, 2);
  assert.ok(primaryQueries.every((query) => /night market/i.test(query)));
  assert.ok(plan.plannedQueries.every(({ query }) => !/this weekend/i.test(query)));
});

test('live music expands in a controlled way and local experience routes differently from tourist highlights', () => {
  const livePlan = createSearchPlan(createResolvedSearchRequest('live music tonight', context(), 'NORMAL', now));
  assert.ok(livePlan.plannedQueries.some(({ query }) => /gigs/i.test(query)));
  assert.ok(livePlan.plannedQueries.length <= SEARCH_BUDGETS.NORMAL.maxQueries);

  const localPlan = createSearchPlan(createResolvedSearchRequest('local experience', context(), 'NORMAL', now));
  const touristPlan = createSearchPlan(createResolvedSearchRequest('tourist highlights', context(), 'NORMAL', now));
  assert.notDeepEqual(localPlan.discoveryIntents, touristPlan.discoveryIntents);
  assert.notDeepEqual(localPlan.plannedQueries.map(({ query }) => query), touristPlan.plannedQueries.map(({ query }) => query));
});

test('QUICK, NORMAL and DEEP budgets are bounded and monotonic', () => {
  assert.ok(SEARCH_BUDGETS.QUICK.maxQueries < SEARCH_BUDGETS.NORMAL.maxQueries);
  assert.ok(SEARCH_BUDGETS.NORMAL.maxQueries < SEARCH_BUDGETS.DEEP.maxQueries);
  assert.ok(SEARCH_BUDGETS.DEEP.maxWebSearchCalls <= SEARCH_BUDGETS.DEEP.maxQueries);
});

test('live intent freshness requires current-state verification for stale candidates', () => {
  const policy = resolveFreshnessPolicy(['whats_on']);
  assert.equal(policy.requiresLiveVerification, true);
  assert.equal(candidateNeedsCurrentStateVerification(activity({ freshness: { retrievedAt: '2030-08-19T00:00:00.000Z' } }), policy, now), true);
});

test('current-state language marks the resolved request for live verification', () => {
  const request = createResolvedSearchRequest('what is on right now', context(), 'NORMAL', now);
  assert.equal(request.requiresLiveVerification, true);
});

test('disabled web search is safe and returns no recommendation-like records', async () => {
  const plan = createSearchPlan(createResolvedSearchRequest('culture tonight', context(), 'QUICK', now));
  const result = await new DisabledWebSearchGateway().search(plan.plannedQueries[0]!);
  assert.deepEqual(result.leads, []);
  assert.equal(result.status, 'DISABLED');
});

test('mock gateway returns explicitly branded discovery leads only', async () => {
  const fixtures = JSON.parse(await readFile(resolve(directory, 'fixtures/search-intelligence.json'), 'utf8')) as Record<string, Omit<WebSearchLead, 'kind' | 'retrievedAt'>>;
  const gateway = new MockWebSearchGateway(() => [fixtures.adelaideNow!], () => now);
  const plan = createSearchPlan(createResolvedSearchRequest('what is on now', context(), 'QUICK', now));
  const result = await gateway.search(plan.plannedQueries[0]!);
  assert.equal(result.leads[0]?.kind, 'DISCOVERY_LEAD');
  assert.equal('eligibilityStatus' in result.leads[0]!, false);
  assert.equal('recommendationCandidate' in result.leads[0]!, false);
});

test('a stale previous-year publication is not mistaken for an event occurrence date', async () => {
  const fixtures = JSON.parse(await readFile(resolve(directory, 'fixtures/search-intelligence.json'), 'utf8')) as Record<string, { publishedAt?: string }>;
  const candidate = activity({ startsAt: undefined, provenance: [{
    ...activity().provenance[0]!, publishedAt: fixtures.stalePreviousYear?.publishedAt,
  }] });
  const result = validateTemporalConsistency(candidate, [resolveTemporalRequest('tonight', context(), now).resolvedTimeWindows[0]!]);
  assert.equal(result.status, 'INSUFFICIENT_EVIDENCE');
  assert.equal(result.publicationDates[0], '2029-08-20T02:00:00.000Z');
});

const eventSource = (id: string, authority: SourceAuthority): SourceDefinition => ({
  id,
  name: id,
  sourceType: authority === 'BLOG' ? 'WEB_DISCOVERY' : 'STRUCTURED_EVENTS',
  categories: ['events'],
  accessMethod: 'STRUCTURED_WEB',
  authority,
  enabled: true,
  priority: authority === 'OFFICIAL_ORGANIZER' ? 100 : 50,
  legalUsageStatus: 'APPROVED',
});

const parsedEvent = (source: SourceDefinition, startsAt: string): ActivityCandidate =>
  schemaOrgEventParser.parse({
    '@type': 'Event', '@id': `${source.id}:river-concert`, name: 'River Concert', startDate: startsAt,
    endDate: '2030-08-20T11:30:00.000Z', datePublished: '2030-08-20T01:00:00.000Z',
    location: { name: 'River Stage', address: '1 River Road, Melbourne', geo: { latitude: -37.81, longitude: 144.96 } },
  }, { source, sourceUrl: `https://${source.id}.example/river-concert`, retrievedAt: now.toISOString() })[0]!;

const ticketmasterEvent = (): ActivityCandidate => normalizeDiscoveryCandidate({
  kind: 'EVENT', id: 'ticketmaster:river-concert', provider: 'ticketmaster', providerId: 'river-concert',
  source: 'ticketmaster_discovery', name: 'River Concert', venueName: 'River Stage',
  latitude: -37.81, longitude: 144.96, address: '1 River Road, Melbourne', tags: ['event'],
  startsAt: '2030-08-20T10:00:00.000Z', endsAt: '2030-08-20T11:30:00.000Z', opportunityScarcity: 0.8,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
} satisfies EventCandidate, now.toISOString());

test('actual multi-source merge preserves a lower-authority temporal conflict', () => {
  const official = parsedEvent(eventSource('official-organizer', 'OFFICIAL_ORGANIZER'), '2030-08-20T10:00:00.000Z');
  const olderPage = parsedEvent(eventSource('trusted-blog', 'BLOG'), '2030-08-20T09:00:00.000Z');
  const merged = createEntityResolution().resolve([official, ticketmasterEvent(), olderPage])[0]!;
  assert.equal(merged.startsAt, '2030-08-20T10:00:00.000Z');
  assert.equal(merged.fieldConfidence.startTime?.sourceId, 'official-organizer');
  assert.equal(merged.provenance.length, 3);
  assert.ok(merged.provenance.every(({ fieldValues }) => fieldValues?.startTime && fieldValues.endTime));
  const result = validateTemporalConsistency(merged, [resolveTemporalRequest('tonight', context(), now).resolvedTimeWindows[0]!]);
  assert.equal(result.status, 'CONFLICT');
  assert.deepEqual(new Set(result.conflictingStartTimes), new Set(['2030-08-20T09:00:00.000Z', '2030-08-20T10:00:00.000Z']));
});

test('actual agreeing event sources remain temporally consistent after merge', () => {
  const official = parsedEvent(eventSource('official-organizer', 'OFFICIAL_ORGANIZER'), '2030-08-20T10:00:00.000Z');
  const merged = createEntityResolution().resolve([official, ticketmasterEvent()])[0]!;
  assert.equal(validateTemporalConsistency(
    merged,
    [resolveTemporalRequest('tonight', context(), now).resolvedTimeWindows[0]!],
  ).status, 'CONSISTENT');
});

test('partial gateway failure preserves successful evidence and diagnostics', async () => {
  let calls = 0;
  const gateway = new MockWebSearchGateway(() => ++calls === 1
    ? [{ title: 'Official event', url: 'https://official.example/one', snippet: 'Tonight', sourceDomain: 'official.example', publishedAt: now.toISOString() }]
    : new Error('temporary failure'), () => now);
  const result = await orchestrateSearch('live music tonight', context(), gateway, { depth: 'QUICK', now });
  assert.equal(result.leads.length, 1);
  assert.ok(result.diagnostics.some(({ status }) => status === 'FAILED'));
});

test('low-result search performs bounded planner-level recovery', async () => {
  const gateway = new MockWebSearchGateway(() => [], () => now);
  const result = await orchestrateSearch('local experience', context(), gateway, { depth: 'NORMAL', now });
  assert.ok(result.recoveryActions.includes('WIDEN_TERMS'));
  assert.ok(result.diagnostics.length <= SEARCH_BUDGETS.NORMAL.maxQueries);
  assert.ok(result.diagnostics.length <= SEARCH_BUDGETS.NORMAL.maxWebSearchCalls);
});

test('geographic recovery carries structured widening metadata within the existing cap', () => {
  const plan = createSearchPlan(createResolvedSearchRequest('local experience', context(), 'NORMAL', now));
  const primary = plan.plannedQueries[0]!;
  const widenedTerms = planSearchRecovery(primary, 0, SEARCH_BUDGETS.NORMAL)!.query;
  const widenedGeography = planSearchRecovery(widenedTerms, 1, SEARCH_BUDGETS.NORMAL)!.query;
  assert.equal(primary.geographyStrategy, 'PRIMARY');
  assert.equal(widenedGeography.recoveryStage, 'GEOGRAPHY_WIDENED');
  assert.equal(widenedGeography.geographyStrategy, 'WIDER_WITHIN_PRODUCT_CAP');
  assert.equal(widenedGeography.query, widenedTerms.query);
});

test('high-confidence coverage reaches saturation and stops further searching', async () => {
  const gateway = new MockWebSearchGateway((query) => Array.from({ length: 6 }, (_unused, index) => ({
    title: `Lead ${query.id} ${index}`, url: `https://source${index % 3}.example/${query.id}/${index}`,
    snippet: 'Current verified lead', sourceDomain: `source${index % 3}.example`, publishedAt: now.toISOString(),
  })), () => now);
  const result = await orchestrateSearch('', context(), gateway, { depth: 'QUICK', now });
  assert.equal(result.saturated, true);
  assert.equal(result.diagnostics.length, 2);
});

test('LIVE freshness never promotes undated or stale pages merely because retrieval is recent', () => {
  const livePolicy = resolveFreshnessPolicy(['whats_on'], "what's on now", [
    resolveTemporalRequest('now', context(), now).resolvedTimeWindows[0]!,
  ], now);
  const confidence = calculateSearchConfidence({
    plannedQueryCount: 1, successfulQueryCount: 1, requestedWindowCount: 1, coveredWindowCount: 1,
    requestedIntents: ['whats_on'], coveredIntents: ['whats_on'], freshnessPolicy: livePolicy, now,
    leads: [
      { kind: 'DISCOVERY_LEAD', title: 'Current', url: 'https://current.example', snippet: 'Current', sourceDomain: 'current.example', publishedAt: now.toISOString(), retrievedAt: now.toISOString() },
      { kind: 'DISCOVERY_LEAD', title: 'Undated', url: 'https://undated.example', snippet: 'Undated', sourceDomain: 'undated.example', retrievedAt: now.toISOString() },
      { kind: 'DISCOVERY_LEAD', title: 'Stale', url: 'https://stale.example', snippet: 'Stale', sourceDomain: 'stale.example', publishedAt: '2029-08-20T02:30:00.000Z', retrievedAt: now.toISOString() },
    ],
  });
  assert.equal(confidence.highConfidenceLeadCount, 1);
  assert.equal(confidence.freshnessConfidence, 1 / 3);
  assert.equal(shouldStopSearching(confidence), false);
});

test('several undated live leads fetched now cannot trigger saturation', async () => {
  const gateway = new MockWebSearchGateway((query) => Array.from({ length: 6 }, (_unused, index) => ({
    title: `Undated ${index}`, url: `https://undated${index % 3}.example/${query.id}/${index}`,
    snippet: 'No publication evidence', sourceDomain: `undated${index % 3}.example`,
  })), () => now);
  const result = await orchestrateSearch("what's on now", context(), gateway, { depth: 'QUICK', now });
  assert.equal(result.confidence.highConfidenceLeadCount, 0);
  assert.equal(result.saturated, false);
});

test('future event searches use proportionate source freshness while retaining final verification', () => {
  const tonight = createResolvedSearchRequest('live music tonight', context(), 'NORMAL', now);
  const tomorrow = createResolvedSearchRequest('live music tomorrow', context(), 'NORMAL', now);
  const nextTuesday = createResolvedSearchRequest('live music next Tuesday', context(), 'NORMAL', now);
  assert.equal(tonight.freshnessPolicy.requirement, 'LIVE');
  assert.equal(tomorrow.freshnessPolicy.requirement, 'CURRENT_DAY');
  assert.equal(nextTuesday.freshnessPolicy.requirement, 'RECENT');
  assert.equal(nextTuesday.requiresLiveVerification, true);
});

test('search confidence is query-level coverage, not candidate eligibility', () => {
  const confidence = calculateSearchConfidence({
    plannedQueryCount: 1, successfulQueryCount: 1, requestedWindowCount: 1, coveredWindowCount: 1,
    requestedIntents: ['whats_on'], coveredIntents: ['whats_on'], now,
    leads: Array.from({ length: 6 }, (_unused, index) => ({
      kind: 'DISCOVERY_LEAD', title: `${index}`, url: `https://s${index % 3}.example/${index}`, snippet: 'lead',
      sourceDomain: `s${index % 3}.example`, retrievedAt: now.toISOString(), publishedAt: now.toISOString(),
    })),
  });
  assert.equal(shouldStopSearching(confidence), true);
  assert.equal('verificationStatus' in confidence, false);
});

test('LocalExperienceSignals exists only as an optional future scoring seam', () => {
  const signals: LocalExperienceSignals = { localDistinctiveness: 0.8, evidenceSourceIds: ['tourism'] };
  assert.equal(signals.localDistinctiveness, 0.8);
});

test('a valid event outside the requested window is rejected without silent repair', () => {
  const window: ResolvedTimeWindow = resolveTemporalRequest('tonight', context(), now).resolvedTimeWindows[0]!;
  const result = validateTemporalConsistency(activity({ startsAt: '2030-08-21T09:00:00.000Z' }), [window]);
  assert.equal(result.status, 'OUTSIDE_REQUEST_WINDOW');
});

test('Blank Surprise and Around Me do not import or route through the M1 planner', async () => {
  const [surprise, aroundMe, doScreen] = await Promise.all([
    readFile(resolve(directory, '../src/features/discovery/surpriseDiscovery.ts'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
  ]);
  assert.doesNotMatch(surprise, /searchIntelligence/);
  assert.doesNotMatch(aroundMe, /searchIntelligence/);
  assert.doesNotMatch(doScreen, /orchestrateSearch|createResolvedSearchRequest/);
});
