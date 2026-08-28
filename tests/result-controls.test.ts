import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';

import { normalizeDiscoveryCandidate } from '../src/features/discovery/activityCandidate';
import type { RouteFeasibilityEvaluation } from '../src/features/discovery/routeFeasibilityCoordinator';
import type { WebSearchLead } from '../src/features/discovery/searchIntelligence/webSearchGateway';
import {
  buildEligibleCandidatePool,
  type EligibilityContext,
} from '../src/features/recommendations/eligibility';
import {
  buildResultControlledPool,
  evaluateResultControl,
  isResultControlCandidate,
  type ResultControlEvidence,
  type TravelModeAuthority,
} from '../src/features/recommendations/resultControls';
import { createRecommendationHistoryEntry } from '../src/features/recommendations/recommendationHistory';
import type { DiscoveryCandidate, EventCandidate, PlaceCandidate } from '../src/types/place';

const CENTER = { latitude: -34.9285, longitude: 138.6007 };
const REQUESTED = '2030-08-20T10:00:00.000Z';
const TWENTY_FOUR_HOURS = [{ open: { day: 0, hour: 0, minute: 0 } }];

const place = (id: string, overrides: Partial<PlaceCandidate> = {}): PlaceCandidate => ({
  id,
  providerId: id,
  provider: 'google_places',
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: id,
  primaryType: 'cafe',
  types: ['cafe'],
  latitude: CENTER.latitude,
  longitude: CENTER.longitude,
  distanceKm: 1,
  isOpen: true,
  regularOpeningPeriods: TWENTY_FOUR_HOURS,
  tags: ['cafe'],
  ...overrides,
});

const event = (id: string, overrides: Partial<EventCandidate> = {}): EventCandidate => ({
  id,
  providerId: id,
  provider: 'ticketmaster',
  source: 'ticketmaster',
  sourceType: 'ticketing',
  kind: 'EVENT',
  name: id,
  latitude: CENTER.latitude,
  longitude: CENTER.longitude,
  distanceKm: 1,
  tags: ['event'],
  startsAt: '2030-08-20T11:00:00.000Z',
  endsAt: '2030-08-20T13:00:00.000Z',
  attendanceMode: 'FIXED_START',
  eventStatus: 'onsale',
  opportunityScarcity: 0.8,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
  ...overrides,
});

const context = (overrides: Partial<EligibilityContext> = {}): EligibilityContext => ({
  locationMode: 'CURRENT',
  searchCenter: CENTER,
  timeZone: 'Australia/Adelaide',
  requestedDateTime: REQUESTED,
  timeMode: 'NOW',
  availabilityMinutes: 180,
  maximumDistanceKm: 20,
  query: '',
  rejectedPlaceIds: [],
  recentRecommendations: [],
  evidenceObservedAt: REQUESTED,
  now: new Date(REQUESTED),
  ...overrides,
});

const ids = (candidates: readonly DiscoveryCandidate[]): string[] =>
  candidates.map((candidate) => `${candidate.provider}:${candidate.providerId}`);

const assertParity = (
  candidates: readonly DiscoveryCandidate[],
  eligibilityContext: EligibilityContext,
): void => {
  const existing = buildEligibleCandidatePool(candidates, eligibilityContext);
  const controlled = buildResultControlledPool(candidates, eligibilityContext);
  assert.deepEqual(ids(controlled.eligibleCandidates), ids(existing.eligibleCandidates));
  assert.equal(controlled.diagnostics.eligibilityAllowedCount, existing.eligibleCandidates.length);
};

test('Result Controls preserves representative baseline hard-eligibility sets', () => {
  const open = place('open');
  const fixtures = [
    open,
    place('closed', { isOpen: false }),
    place('unknown-hours', { isOpen: undefined, regularOpeningPeriods: undefined }),
    place('permanently-closed', { businessStatus: 'CLOSED_PERMANENTLY' }),
    place('supermarket', { primaryType: 'supermarket', types: ['supermarket'], tags: ['supermarket'] }),
    place('overnight-beach', { primaryType: 'beach', types: ['beach'], tags: ['beach'] }),
    place('too-far', { latitude: CENTER.latitude + 1, distanceKm: 111 }),
    place('budget-mismatch', { priceLevel: 3 }),
    event('fixed-start'),
    event('cancelled', { eventStatus: 'cancelled' }),
    event('expired', {
      startsAt: '2030-08-20T07:00:00.000Z',
      endsAt: '2030-08-20T08:00:00.000Z',
    }),
    event('already-started', {
      startsAt: '2030-08-20T09:00:00.000Z',
      endsAt: '2030-08-20T12:00:00.000Z',
    }),
  ];
  assertParity(fixtures, context({ maximumPriceLevel: 2 }));
  assertParity([place('future-open')], context({ timeMode: 'FUTURE' }));
  assertParity(
    [open],
    context({ recentRecommendations: [createRecommendationHistoryEntry(open)] }),
  );

  const supermarket = place('utility', {
    primaryType: 'supermarket', types: ['supermarket'], tags: ['supermarket'],
  });
  const explicitUtility = context({ query: 'supermarket' });
  assertParity([supermarket], explicitUtility);
  assert.deepEqual(ids(buildResultControlledPool([supermarket], explicitUtility).eligibleCandidates), [
    'google_places:utility',
  ]);
});

test('baseline exclusions map to stable central reasons and always win', () => {
  const decision = evaluateResultControl(place('closed', { isOpen: false }), context(), {
    route: routeEvidence('ASSUMED', true),
  });
  assert.equal(decision.disposition, 'HARD_EXCLUDE');
  assert.ok(decision.reasons.includes('CLOSED'));
});

test('structured ActivityCandidate safety, blocking and legal evidence hard exclude', () => {
  const candidate = place('structured');
  const normalized = normalizeDiscoveryCandidate(candidate, REQUESTED);
  for (const activityCandidate of [
    { ...normalized, attributes: { unsafe: true } },
    { ...normalized, attributes: { blocked: true } },
    { ...normalized, legalUsageStatus: 'REVIEW_REQUIRED' as const },
  ]) {
    assert.equal(
      evaluateResultControl(candidate, context(), { activityCandidate }).disposition,
      'HARD_EXCLUDE',
    );
  }
  const unverified = {
    ...normalized,
    verificationStatus: 'PARTIALLY_VERIFIED' as const,
    eligibilityStatus: 'NEEDS_VERIFICATION' as const,
  };
  assert.equal(
    evaluateResultControl(candidate, context(), { activityCandidate: unverified }).disposition,
    'REQUIRE_VERIFICATION',
  );
});

test('candidate title alone never creates an unsafe classification', () => {
  const decision = evaluateResultControl(
    place('words-only', { name: 'Dangerous illegal weapon words' }),
    context(),
  );
  assert.equal(decision.disposition, 'ALLOW');
  assert.equal(decision.reasons.includes('UNSAFE'), false);
  assert.equal(decision.reasons.includes('BLOCKED'), false);
});

const infeasibleRoute: RouteFeasibilityEvaluation = {
  finalistIndex: 0,
  route: {
    distanceMeters: 12_000,
    durationMinutes: 45,
    arrivalTime: '2030-08-20T10:45:00.000Z',
    requestedAt: REQUESTED,
    travelMode: 'TRANSIT',
    provider: 'google-routes',
  },
  arrivalFeasibility: {
    feasible: false,
    estimatedTravelMinutes: 45,
    arrivalAt: '2030-08-20T10:45:00.000Z',
    confidence: 'HIGH',
    source: 'ROUTE',
  },
  diagnostics: {
    provider: 'google-routes',
    travelMode: 'TRANSIT',
    durationMinutes: 45,
    distanceMeters: 12_000,
    feasibility: false,
    confidence: 'HIGH',
    source: 'ROUTE',
    providerStatus: 'HEALTHY',
    latencyMs: 20,
    cacheHit: false,
  },
};

const routeEvidence = (
  travelModeAuthority: TravelModeAuthority,
  feasible = false,
  locationMode: EligibilityContext['locationMode'] = 'CURRENT',
): NonNullable<ResultControlEvidence['route']> => ({
  travelModeAuthority,
  locationMode,
  authoritativeOrigin: locationMode === 'CURRENT',
  evaluation: feasible
    ? {
        ...infeasibleRoute,
        arrivalFeasibility: { ...infeasibleRoute.arrivalFeasibility, feasible: true },
        diagnostics: { ...infeasibleRoute.diagnostics, feasibility: true },
      }
    : infeasibleRoute,
});

test('route controls hard exclude only explicit, authoritative infeasibility', () => {
  const candidate = place('route-candidate');
  assert.equal(
    evaluateResultControl(candidate, context(), { route: routeEvidence('EXPLICIT') }).disposition,
    'HARD_EXCLUDE',
  );
  assert.equal(
    evaluateResultControl(candidate, context(), { route: routeEvidence('ASSUMED') }).disposition,
    'SOFT_CONTROL',
  );
  assert.equal(
    evaluateResultControl(candidate, context(), { route: routeEvidence('UNKNOWN') }).disposition,
    'ALLOW',
  );
  assert.equal(
    evaluateResultControl(candidate, context({ locationMode: 'DESTINATION' }), {
      route: routeEvidence('EXPLICIT', false, 'DESTINATION'),
    }).disposition,
    'ALLOW',
  );
  assert.equal(
    evaluateResultControl(candidate, context(), {
      route: { ...routeEvidence('EXPLICIT'), authoritativeOrigin: false },
    }).disposition,
    'ALLOW',
  );
  const failedProvider = {
    ...infeasibleRoute,
    route: undefined,
    arrivalFeasibility: { feasible: true, confidence: 'UNKNOWN' as const, source: 'NONE' as const },
    diagnostics: {
      ...infeasibleRoute.diagnostics,
      providerStatus: 'UNAVAILABLE' as const,
      confidence: 'UNKNOWN' as const,
      source: 'NONE' as const,
      errorCode: 'PROVIDER_ERROR' as const,
    },
  };
  assert.equal(evaluateResultControl(candidate, context(), {
    route: {
      evaluation: failedProvider,
      travelModeAuthority: 'EXPLICIT',
      locationMode: 'CURRENT',
      authoritativeOrigin: true,
    },
  }).disposition, 'ALLOW');
});

test('4D suppression evidence is synchronous and excludes or pauses participation', () => {
  const candidates = [place('none'), place('review'), place('suppressed')];
  const pool = buildResultControlledPool(candidates, context(), {
    suppressionProvider: {
      getEvidence(candidate) {
        if (candidate.id === 'review') return { status: 'REVIEW_REQUIRED', reason: 'SAFETY_REVIEW' };
        if (candidate.id === 'suppressed') return { status: 'SUPPRESSED', reason: 'MODERATION_POLICY' };
        return { status: 'NONE' };
      },
    },
  });
  assert.deepEqual(ids(pool.eligibleCandidates), ['google_places:none']);
  assert.equal(pool.diagnostics.requireVerificationCount, 1);
  assert.equal(pool.diagnostics.suppressedCount, 1);
});

test('WebSearchLead remains discovery evidence and cannot enter Result Controls', () => {
  const lead: WebSearchLead = {
    kind: 'DISCOVERY_LEAD',
    title: 'A lead only',
    url: 'https://example.com/activity',
    snippet: 'Discovery evidence',
    sourceDomain: 'example.com',
    retrievedAt: REQUESTED,
  };
  assert.equal(isResultControlCandidate(lead), false);
});

test('stable discovery and decision authorities do not depend on Result Controls', async () => {
  const stableFiles = [
    'src/features/discovery/surpriseDiscovery.ts',
    'src/features/recommendations/decisionPolicy.ts',
    'src/features/recommendations/outdoorNature.ts',
    'src/features/discovery/searchIntelligence/searchOrchestrator.ts',
    'src/features/discovery/aroundMeController.ts',
    'src/features/discovery/mapIntelligence.ts',
    'src/features/discovery/eventIntelligence.ts',
    'src/features/discovery/supabaseRouteIntelligenceProvider.ts',
  ];
  const sources = await Promise.all(stableFiles.map((file) => readFile(resolve(file), 'utf8')));
  sources.forEach((source, index) => {
    assert.doesNotMatch(source, /resultControls/, stableFiles[index] ?? 'stable authority');
  });
});

test('recommendation and Do hard-filter boundaries use the central controlled pool', async () => {
  const [filters, doScreen] = await Promise.all([
    readFile(resolve('src/features/recommendations/engine/filters.ts'), 'utf8'),
    readFile(resolve('app/(tabs)/do.tsx'), 'utf8'),
  ]);
  assert.match(filters, /applyHardFilters[\s\S]*buildResultControlledPool/);
  assert.match(doScreen, /buildResultControlledPool/);
  assert.doesNotMatch(doScreen, /buildEligibleCandidatePool/);
});
