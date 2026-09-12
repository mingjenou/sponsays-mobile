import assert from 'node:assert/strict';
import test from 'node:test';
import type { DiscoveryContext } from '../src/features/discovery/context';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import { DEFAULT_DISCOVERY_FILTERS } from '../src/features/discovery/options';
import {
  applyFinalEmptySurpriseOutdoorInvariant,
  balanceSurpriseCandidateUniverse,
  buildSurpriseRecommendationPool,
  createSurpriseCandidateSession,
  markSurpriseCandidateShown,
  type SurpriseCandidateSession,
  type SurpriseDiscoveryResult,
} from '../src/features/discovery/surpriseDiscovery';
import {
  classifySponSaysDecisionLane,
  type SponSaysDecisionLane,
} from '../src/features/recommendations/decisionPolicy';
import {
  buildEligibleCandidatePool,
  validateFinalRecommendation,
  type EligibilityContext,
} from '../src/features/recommendations/eligibility';
import { makeRecommendation, type RecommendationContext } from '../src/features/recommendations/engine';
import { createEligibilityContextFromRecommendation } from '../src/features/recommendations/engine/filters';
import {
  createRecommendationHistoryEntry,
  type RecommendationHistoryEntry,
} from '../src/features/recommendations/recommendationHistory';
import type { DiscoveryCandidate, EventCandidate, PlaceCandidate } from '../src/types/place';

const center = { latitude: -34.9285, longitude: 138.6007, source: 'device' as const };
const daytimeNow = () => new Date('2026-08-28T06:00:00.000Z'); // 15:30 in Australia/Adelaide.

const place = (id: string, primaryType: string, extra: Partial<PlaceCandidate> = {}): PlaceCandidate => ({
  id,
  providerId: id,
  provider: 'google_places',
  source: 'google_places_text_search',
  kind: 'PLACE',
  name: id,
  primaryType,
  primaryTypeDisplayName: primaryType.replaceAll('_', ' '),
  providerTypeLabel: primaryType.replaceAll('_', ' '),
  types: [primaryType],
  tags: [primaryType],
  latitude: center.latitude,
  longitude: center.longitude,
  distanceKm: 1,
  isOpen: true,
  rating: 4.5,
  userRatingCount: 200,
  ...extra,
});

const event = (id: string, now: Date): EventCandidate => ({
  id,
  providerId: id,
  provider: 'ticketmaster',
  source: 'ticketmaster_discovery_api',
  sourceType: 'ticketing',
  kind: 'EVENT',
  name: id,
  category: 'Event',
  tags: ['event'],
  latitude: center.latitude,
  longitude: center.longitude,
  startsAt: new Date(now.getTime() + 30 * 60_000).toISOString(),
  endsAt: new Date(now.getTime() + 150 * 60_000).toISOString(),
  timeZone: 'Australia/Adelaide',
  attendanceMode: 'FIXED_START',
  eventStatus: 'onsale',
  opportunityScarcity: 0.8,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
});

const discoveryContext = (now: Date): DiscoveryContext => ({
  locationMode: 'CURRENT',
  searchCenter: center,
  locationLabel: 'Current location',
  timeZone: 'Australia/Adelaide',
  temporalMode: 'NOW',
  requestedDateTime: now.toISOString(),
  query: '',
  searchMode: 'EMPTY_SURPRISE',
  filters: {
    ...DEFAULT_DISCOVERY_FILTERS,
    location: { mode: 'current', label: 'Current location', timeZone: 'Australia/Adelaide' },
    timeMode: 'NOW',
    requestedDateTime: now.toISOString(),
    availability: 'flexible',
  },
});

const recommendationContext = (
  now: Date,
  history: readonly RecommendationHistoryEntry[],
): RecommendationContext => {
  const context = discoveryContext(now);
  return {
    discoveryContext: context,
    discoveryIntent: createDiscoveryIntent('', context.filters!),
    interests: [],
    maximumDistanceKm: 20,
    availableMinutes: 360,
    requestedDateTime: context.requestedDateTime,
    timeZone: context.timeZone,
    timeMode: context.temporalMode,
    partySize: 'two',
    requireOpenNow: true,
    rejectedPlaceIds: [],
    recentRecommendations: [...history],
  };
};

const result = (candidates: DiscoveryCandidate[]): SurpriseDiscoveryResult => ({
  candidates,
  provenance: new Map(candidates.map((candidate) => [
    `${candidate.provider}:${candidate.providerId}`,
    ['semantic_search'] as const,
  ])),
  diagnostics: {
    semanticRawCount: candidates.length,
    nearbyRawCount: 0,
    eventRawCount: 0,
    mergedRawCount: candidates.length,
    uniqueAfterDedupeCount: candidates.length,
    sourceDistribution: {
      semantic_search: candidates.length,
      nearby_support: 0,
      ticketmaster: 0,
      diversity_expansion: 0,
    },
    diversityExpansionTriggered: false,
    diversityExpansionCandidateCount: 0,
  },
  providerHealth: 'HEALTHY',
  semanticGrounding: 'disabled',
});

const selectThroughDoPipeline = ({
  candidates,
  session,
  history,
  now,
  laneRandom = () => 0.999,
  sampleRandom = () => 0.5,
}: {
  candidates: DiscoveryCandidate[];
  session: SurpriseCandidateSession;
  history: RecommendationHistoryEntry[];
  now: Date;
  laneRandom?: () => number;
  sampleRandom?: () => number;
}) => {
  const context = recommendationContext(now, history);
  const eligible = buildEligibleCandidatePool(
    candidates,
    createEligibilityContextFromRecommendation(context, now),
  ).eligibleCandidates;
  const recommendationPool = buildSurpriseRecommendationPool(session, eligible, laneRandom);
  const invariant = applyFinalEmptySurpriseOutdoorInvariant(
    recommendationPool.candidates,
    context.discoveryContext!,
  );
  const recommendation = makeRecommendation(
    invariant.candidates,
    context,
    sampleRandom,
    undefined,
    now,
  );
  assert.ok(recommendation);
  return {
    recommendation,
    pool: recommendationPool,
    session: markSurpriseCandidateShown(recommendationPool.session, recommendation.place),
    history: [...history, createRecommendationHistoryEntry(recommendation.place)],
  };
};

test('the next planned lane is selected from a full eligible universe larger than the family cap', () => {
  const now = daytimeNow();
  const shownFood = place('shown-food', 'restaurant');
  const candidates = [
    shownFood,
    ...Array.from({ length: 30 }, (_, index) => place(`live-${index}`, 'live_music_venue')),
    place('only-entertainment', 'performing_arts_theater'),
    place('available-food', 'restaurant'),
    place('activity', 'bowling_alley'),
    place('nature', 'park'),
    place('city', 'museum'),
    place('nightlife', 'bar'),
    place('dessert', 'bakery'),
  ];
  const history = [createRecommendationHistoryEntry(shownFood)];
  const eligible = buildEligibleCandidatePool(
    candidates,
    createEligibilityContextFromRecommendation(recommendationContext(now, history), now),
  ).eligibleCandidates;
  assert.ok(eligible.length > 25);
  assert.ok(new Set(eligible.map(classifySponSaysDecisionLane)).size >= 7);
  assert.equal(
    balanceSurpriseCandidateUniverse(eligible).some(({ providerId }) => providerId === 'only-entertainment'),
    false,
  );

  let session = createSurpriseCandidateSession('large', result(candidates), now, 'large', () => 0.999);
  session = markSurpriseCandidateShown(session, shownFood);
  session = {
    ...session,
    plannedLaneOrder: [
      'FOOD', 'ENTERTAINMENT', 'ACTIVE_ACTIVITY', 'NATURE_OUTDOORS',
      'CITY_DISCOVERY', 'LIVE_OR_TEMPORARY', 'SOCIAL_NIGHTLIFE', 'CAFE_DESSERT',
    ],
  };
  const selected = selectThroughDoPipeline({ candidates, session, history, now });
  assert.equal(selected.pool.decisionLane, 'ENTERTAINMENT');
  assert.equal(selected.recommendation.place.providerId, 'only-entertainment');
});

test('initial recommendation plus five replacements preserve six-lane coverage through the Do pipeline', () => {
  const now = daytimeNow();
  const candidates = [
    place('food', 'restaurant'),
    place('city', 'museum'),
    place('activity', 'bowling_alley'),
    place('nature', 'park'),
    place('cinema', 'movie_theater'),
    event('event', now),
  ];
  let session = createSurpriseCandidateSession('six', result(candidates), now, 'six', () => 0.999);
  let history: RecommendationHistoryEntry[] = [];
  const lanes: SponSaysDecisionLane[] = [];
  for (let index = 0; index < 6; index += 1) {
    const selected = selectThroughDoPipeline({ candidates, session, history, now });
    session = selected.session;
    history = selected.history;
    lanes.push(classifySponSaysDecisionLane(selected.recommendation.place));
  }
  assert.equal(new Set(lanes).size, 6);
});

test('restaurant and museum volume cannot crowd out early material lanes in the Do pipeline', () => {
  const now = daytimeNow();
  const candidates = [
    ...Array.from({ length: 30 }, (_, index) => place(`food-${index}`, 'restaurant')),
    ...Array.from({ length: 30 }, (_, index) => place(`museum-${index}`, 'museum')),
    place('bowling', 'bowling_alley'),
    place('outdoors', 'park'),
    place('cinema', 'movie_theater'),
    event('event', now),
    place('bakery', 'bakery'),
  ];
  let session = createSurpriseCandidateSession('balanced', result(candidates), now, 'balanced', () => 0.999);
  let history: RecommendationHistoryEntry[] = [];
  const lanes: SponSaysDecisionLane[] = [];
  for (let index = 0; index < 6; index += 1) {
    const selected = selectThroughDoPipeline({
      candidates,
      session,
      history,
      now,
      laneRandom: () => 0,
    });
    session = selected.session;
    history = selected.history;
    lanes.push(classifySponSaysDecisionLane(selected.recommendation.place));
  }
  assert.ok(lanes.filter((lane) => lane === 'FOOD').length <= 1);
  assert.ok(lanes.filter((lane) => lane === 'CITY_DISCOVERY').length <= 1);
  assert.deepEqual(
    new Set(lanes),
    new Set([
      'CITY_DISCOVERY', 'ACTIVE_ACTIVITY', 'NATURE_OUTDOORS',
      'ENTERTAINMENT', 'LIVE_OR_TEMPORARY', 'CAFE_DESSERT',
    ]),
  );
});

test('a planned lane with no eligible candidates is removed before the next available lane is used', () => {
  const now = daytimeNow();
  const shownFood = place('shown', 'restaurant');
  const cinema = place('cinema', 'movie_theater');
  let session = createSurpriseCandidateSession('skip', result([shownFood, cinema]), now, 'skip', () => 0.999);
  session = markSurpriseCandidateShown(session, shownFood);
  session = {
    ...session,
    availableDecisionLanes: ['FOOD', 'ACTIVE_ACTIVITY', 'ENTERTAINMENT'],
    plannedLaneOrder: ['FOOD', 'ACTIVE_ACTIVITY', 'ENTERTAINMENT'],
  };
  const pool = buildSurpriseRecommendationPool(session, [cinema]);
  assert.deepEqual(pool.skippedDecisionLanes, ['ACTIVE_ACTIVITY']);
  assert.equal(pool.decisionLane, 'ENTERTAINMENT');
  assert.equal(pool.session.plannedLaneOrder.includes('ACTIVE_ACTIVITY'), false);
  assert.deepEqual(pool.candidates, [cinema]);
});

test('makeRecommendation preserves one injected decision instant through hard and final validation', () => {
  const now = daytimeNow();
  const candidate = event('event-at-decision-time', now);
  const context = recommendationContext(now, []);
  let validatorContext: EligibilityContext | undefined;
  const recommendation = makeRecommendation(
    [candidate],
    context,
    () => 0.5,
    (finalist, eligibilityContext) => {
      validatorContext = eligibilityContext;
      return validateFinalRecommendation(finalist, eligibilityContext);
    },
    now,
  );

  assert.equal(recommendation?.place.providerId, candidate.providerId);
  assert.notEqual(validatorContext?.now, now);
  assert.equal(validatorContext?.now.getTime(), now.getTime());
  assert.equal(validatorContext?.requestedDateTime, now.toISOString());

  const afterExpiry = new Date(now.getTime() + 180 * 60_000);
  assert.equal(
    makeRecommendation([candidate], context, () => 0.5, undefined, afterExpiry),
    undefined,
  );
});

test('custom validator Date mutation is isolated from the caller and other candidates', () => {
  const now = daytimeNow();
  const candidates = [
    event('mutation-isolation-one', now),
    event('mutation-isolation-two', now),
  ];
  const validatorDates: Date[] = [];
  const observedTimestamps: number[] = [];

  const recommendation = makeRecommendation(
    candidates,
    recommendationContext(now, []),
    () => 0.5,
    (finalist, eligibilityContext) => {
      validatorDates.push(eligibilityContext.now);
      observedTimestamps.push(eligibilityContext.now.getTime());
      if (validatorDates.length === 1) eligibilityContext.now.setTime(0);
      return validateFinalRecommendation(finalist, eligibilityContext);
    },
    now,
  );

  assert.ok(recommendation);
  assert.deepEqual(observedTimestamps, [now.getTime(), now.getTime()]);
  assert.equal(now.getTime(), daytimeNow().getTime());
  assert.notEqual(validatorDates[0], now);
  assert.notEqual(validatorDates[1], now);
  assert.notEqual(validatorDates[0], validatorDates[1]);
});

test('makeRecommendation fails closed for an invalid injected decision instant', () => {
  const now = daytimeNow();
  const candidate = event('invalid-clock-event', now);
  const context = recommendationContext(now, []);

  assert.equal(
    makeRecommendation([candidate], context, () => 0.5)?.place.providerId,
    undefined,
  );
  assert.equal(
    makeRecommendation([candidate], context, () => 0.5, undefined, new Date(Number.NaN)),
    undefined,
  );
  assert.equal(
    makeRecommendation([candidate], context, () => 0.5, undefined, now)?.place.providerId,
    candidate.providerId,
  );
});

test('makeRecommendation remains functional with its production decision-clock default', () => {
  const now = new Date();
  const candidate = place('production-default-place', 'museum');
  assert.equal(
    makeRecommendation([candidate], recommendationContext(now, []), () => 0.5)?.place.providerId,
    candidate.providerId,
  );

  const safelyExpiredRequest = new Date(Date.now() - 24 * 60 * 60_000);
  const expiredEvent = event('production-default-expired-event', safelyExpiredRequest);
  assert.equal(
    makeRecommendation(
      [expiredEvent],
      recommendationContext(safelyExpiredRequest, []),
      () => 0.5,
    ),
    undefined,
  );
});
