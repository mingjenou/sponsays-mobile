import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { ActivityCandidate } from '../src/features/discovery/activityCandidate';
import type { DiscoveryContext } from '../src/features/discovery/context';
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

test('multi-day event planning emits date-scoped queries without copying coordinates', () => {
  const request = createResolvedSearchRequest('live music Tuesday to Thursday', context(), 'DEEP', now);
  const plan = createSearchPlan(request);
  assert.equal(new Set(plan.plannedQueries.map(({ timeWindow }) => timeWindow.dateKey)).size, 3);
  assert.ok(plan.plannedQueries.every(({ sourceClasses }) => sourceClasses.includes('EVENTS')));
  const debug = createSearchPlanDebugSummary(plan);
  assert.equal('latitude' in debug, false);
  assert.equal('longitude' in debug, false);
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

test('official and extracted event-time disagreement remains an explicit conflict', () => {
  const candidate = activity({
    startsAt: '2030-08-20T09:00:00.000Z',
    fieldConfidence: { startTime: { value: '2030-08-20T10:00:00.000Z', confidence: 0.98, sourceId: 'official' } },
  });
  const result = validateTemporalConsistency(candidate, [resolveTemporalRequest('tonight', context(), now).resolvedTimeWindows[0]!]);
  assert.equal(result.status, 'CONFLICT');
  assert.equal(result.conflictingStartTimes.length, 2);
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

test('high-confidence coverage reaches saturation and stops further searching', async () => {
  const gateway = new MockWebSearchGateway((query) => Array.from({ length: 6 }, (_unused, index) => ({
    title: `Lead ${query.id} ${index}`, url: `https://source${index % 3}.example/${query.id}/${index}`,
    snippet: 'Current verified lead', sourceDomain: `source${index % 3}.example`, publishedAt: now.toISOString(),
  })), () => now);
  const result = await orchestrateSearch('', context(), gateway, { depth: 'QUICK', now });
  assert.equal(result.saturated, true);
  assert.equal(result.diagnostics.length, 2);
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
