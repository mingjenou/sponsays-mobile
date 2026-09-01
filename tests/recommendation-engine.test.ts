import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_REPLACEMENTS_PER_SESSION } from '@/src/constants/recommendations';
import { createDiscoveryIntent } from '@/src/features/discovery/intent';
import { DEFAULT_DISCOVERY_FILTERS } from '@/src/features/discovery/options';
import { mockCandidateProvider } from '@/src/features/discovery/providers/mockProvider';
import { createCandidateSearchRequest } from '@/src/features/discovery/providers/request';
import {
  canRequestReplacement,
  makeRecommendation,
  makeRecommendationDecision,
  RECOMMENDATION_ENGINE_VERSION,
  type RecommendationContext,
} from '@/src/features/recommendations/engine';
import { evaluateCandidateEligibility } from '@/src/features/recommendations/engine/filters';
import { weightedSample } from '@/src/features/recommendations/engine/sampling';
import { qualityScore, scoreCandidate } from '@/src/features/recommendations/engine/scoring';
import {
  BASE_WEIGHTS,
  SPONTANEOUS_CONFIG,
} from '@/src/features/recommendations/engine/weights';
import { projectRecommendationReveal } from '@/src/features/recommendations/revealViewModel';
import {
  beginReplacementTransition,
  type ReplacementTransitionState,
} from '@/src/features/recommendations/replacementTransition';
import { ADELAIDE_PLACES } from '@/src/mocks/places';
import type { PlaceCandidate } from '@/src/types/place';

const contextFor = (
  query: string,
  overrides: Partial<RecommendationContext> = {},
): RecommendationContext => ({
  discoveryIntent: createDiscoveryIntent(query, DEFAULT_DISCOVERY_FILTERS),
  interests: [],
  maximumDistanceKm: 15,
  availableMinutes: 240,
  partySize: 'two',
  rejectedPlaceIds: [],
  ...overrides,
});

const baseCandidate: PlaceCandidate = {
  id: 'candidate',
  name: 'Candidate',
  category: 'Culture',
  latitude: -34.92,
  longitude: 138.6,
  rating: 4.5,
  reviewCount: 100,
  priceLevel: 1,
  distanceKm: 1,
  estimatedDurationMinutes: 60,
  isOpen: true,
  address: 'Adelaide SA',
  tags: ['culture', 'couple'],
};

const DETERMINISTIC_RANDOM_VALUES = [0, 0.35, 0.999] as const;

test('an unsupported non-empty idea fails honestly instead of returning an unrelated place', () => {
  const context = contextFor('tattoo studio');
  const originalContext = structuredClone(context);
  const decision = makeRecommendationDecision(ADELAIDE_PLACES, context, () => 0);
  assert.equal(decision.kind, 'no_result');
  assert.equal(decision.diagnostics.engineVersion, RECOMMENDATION_ENGINE_VERSION);
  assert.equal(decision.diagnostics.intentMatchedCandidateCount, 0);
  assert.equal(decision.suggestions[0]?.constraint, 'idea');
  assert.deepEqual(context, originalContext);
});

test('Adelaide location framing cannot turn unsupported tattoo intent into a match', () => {
  for (const query of [
    'Adelaide tattoo studio',
    '  aDeLaIdE   TaTtOo   StUdIo  ',
    'tattoo studio in Adelaide',
  ]) {
    const decision = makeRecommendationDecision(ADELAIDE_PLACES, contextFor(query), () => 0);
    assert.equal(decision.kind, 'no_result', query);
    assert.equal(decision.diagnostics.intentMatchedCandidateCount, 0, query);
  }
});

test('broad discovery, exact places and supported categories retain meaningful matches', () => {
  for (const query of ['anything', 'anything in Adelaide']) {
    assert.equal(
      makeRecommendationDecision(ADELAIDE_PLACES, contextFor(query), () => 0).kind,
      'recommendation',
      query,
    );
  }

  const exactPlace = makeRecommendation(
    ADELAIDE_PLACES,
    contextFor('Adelaide Central Market'),
    () => 0,
  );
  assert.equal(exactPlace?.place.id, 'central-market');

  for (const query of ['activity', 'food', 'drinks']) {
    assert.ok(makeRecommendation(ADELAIDE_PLACES, contextFor(query), () => 0), query);
  }
});

test('every exact Adelaide fixture name takes precedence across deterministic sampling', () => {
  for (const place of ADELAIDE_PLACES) {
    for (const random of DETERMINISTIC_RANDOM_VALUES) {
      const result = makeRecommendation(ADELAIDE_PLACES, contextFor(place.name), () => random);
      assert.equal(result?.place.id, place.id, `${place.name} at random ${random}`);
    }
  }
});

test('the two garden fixture names always select their exact places', () => {
  for (const [query, expectedId] of [
    ['Adelaide Himeji Garden', 'himeji-garden'],
    ['Adelaide Botanic Garden', 'botanic-garden'],
  ] as const) {
    for (const random of DETERMINISTIC_RANDOM_VALUES) {
      const result = makeRecommendation(ADELAIDE_PLACES, contextFor(query), () => random);
      assert.equal(result?.place.id, expectedId, `${query} at random ${random}`);
    }
  }
});

test('garden remains a broader concept query with bounded sampling variation', () => {
  const selectedPlaceIds = DETERMINISTIC_RANDOM_VALUES.map((random) =>
    makeRecommendation(ADELAIDE_PLACES, contextFor('garden'), () => random)?.place.id,
  );
  assert.ok(selectedPlaceIds.every(Boolean));
  assert.ok(new Set(selectedPlaceIds).size > 1);
});

test('an exact rejected place is not returned', () => {
  const result = makeRecommendation(
    ADELAIDE_PLACES,
    contextFor('Adelaide Himeji Garden', { rejectedPlaceIds: ['himeji-garden'] }),
    () => 0,
  );
  assert.notEqual(result?.place.id, 'himeji-garden');
});

test('exact place-name matching does not bypass hard eligibility', () => {
  const exactPlace: PlaceCandidate = {
    ...baseCandidate,
    id: 'exact-place',
    name: 'Exact Test Place',
    priceLevel: 2,
  };
  const cases: Array<{
    label: string;
    candidate: PlaceCandidate;
    context: RecommendationContext;
  }> = [
    {
      label: 'closed',
      candidate: { ...exactPlace, isOpen: false },
      context: contextFor('Exact Test Place'),
    },
    {
      label: 'distance',
      candidate: { ...exactPlace, distanceKm: 16 },
      context: contextFor('Exact Test Place'),
    },
    {
      label: 'time',
      candidate: { ...exactPlace, estimatedDurationMinutes: 241 },
      context: contextFor('Exact Test Place'),
    },
    {
      label: 'budget',
      candidate: exactPlace,
      context: contextFor('Exact Test Place', { maximumPriceLevel: 1 }),
    },
  ];

  for (const { label, candidate, context } of cases) {
    assert.equal(makeRecommendation([candidate], context, () => 0), undefined, label);
  }
});

test('live music requires explicit live-music evidence', () => {
  const fixtureDecision = makeRecommendationDecision(
    ADELAIDE_PLACES,
    contextFor('Live Music'),
    () => 0,
  );
  assert.equal(fixtureDecision.kind, 'no_result');

  const explicitLiveMusicCandidate: PlaceCandidate = {
    ...baseCandidate,
    id: 'explicit-live-music',
    name: 'Test Music Room',
    category: 'Entertainment',
    tags: ['live music'],
  };
  const explicitDecision = makeRecommendationDecision(
    [explicitLiveMusicCandidate],
    contextFor('Live Music'),
    () => 0,
  );
  assert.equal(explicitDecision.kind, 'recommendation');
  if (explicitDecision.kind === 'recommendation') {
    assert.equal(explicitDecision.recommendation.place.id, 'explicit-live-music');
  }
});

test('negative intent removes prohibited concepts before ranking', () => {
  const result = makeRecommendation(ADELAIDE_PLACES, contextFor('not outdoors'), () => 0);
  assert.ok(result);
  assert.equal(result.place.tags.includes('outdoors'), false);
});

test('hard eligibility fails closed for unknown availability, price and duration', () => {
  const candidates: PlaceCandidate[] = [
    { ...baseCandidate, id: 'unknown-open', isOpen: undefined },
    { ...baseCandidate, id: 'unknown-price', priceLevel: undefined },
    { ...baseCandidate, id: 'unknown-duration', estimatedDurationMinutes: undefined },
    { ...baseCandidate, id: 'eligible' },
  ];
  const report = evaluateCandidateEligibility(
    candidates,
    contextFor('', { maximumPriceLevel: 2 }),
  );
  assert.deepEqual(report.eligible.map((candidate) => candidate.id), ['eligible']);
  assert.equal(report.excludedCandidateCounts.closed, 1);
  assert.equal(report.excludedCandidateCounts.price, 1);
  assert.equal(report.excludedCandidateCounts.duration, 1);
});

test('hard eligibility rejects finite coordinates outside WGS84 bounds', () => {
  const report = evaluateCandidateEligibility(
    [{ ...baseCandidate, latitude: 91 }],
    contextFor(''),
  );
  assert.equal(report.eligible.length, 0);
  assert.equal(report.excludedCandidateCounts.invalid_coordinates, 1);
});

test('ranking is deterministic and weighted components sum to one', () => {
  const context = contextFor('culture');
  const first = scoreCandidate(baseCandidate, context);
  const second = scoreCandidate(baseCandidate, context);
  assert.deepEqual(first, second);
  const weightTotal = Object.values(BASE_WEIGHTS).reduce((total, weight) => total + weight, 0);
  assert.ok(Math.abs(weightTotal - 1) < Number.EPSILON * 10);
  assert.ok(first.score >= 0 && first.score <= 1);
});

test('weighted selection stays inside the configured top pool and relative score floor', () => {
  const context = contextFor('');
  const scoredCandidates = Array.from(
    { length: SPONTANEOUS_CONFIG.poolSize + 2 },
    (_, index) => ({
      ...scoreCandidate(
        { ...baseCandidate, id: `ranked-${index}`, name: `Ranked ${index}` },
        context,
      ),
      score: index === SPONTANEOUS_CONFIG.poolSize + 1 ? 0.5 : 1 - index * 0.02,
    }),
  );

  const selected = weightedSample(scoredCandidates, () => 0.999999);
  assert.ok(selected);
  assert.equal(selected.place.id, `ranked-${SPONTANEOUS_CONFIG.poolSize - 1}`);

  const belowFloor = {
    ...scoredCandidates[0]!,
    place: { ...baseCandidate, id: 'below-floor' },
    score: 0.71,
  };
  const floorSelected = weightedSample(
    [scoredCandidates[0]!, belowFloor],
    () => 0.999999,
  );
  assert.equal(floorSelected?.place.id, 'ranked-0');
});

test('a decision exposes one recommendation rather than a result list', () => {
  const decision = makeRecommendationDecision(ADELAIDE_PLACES, contextFor('culture'), () => 0);
  assert.equal(decision.kind, 'recommendation');
  if (decision.kind !== 'recommendation') return;
  assert.equal(Array.isArray(decision.recommendation), false);
  assert.equal('recommendations' in decision, false);
});

test('the session allows exactly the configured number of replacements', () => {
  for (let count = 0; count < MAX_REPLACEMENTS_PER_SESSION; count += 1) {
    assert.equal(canRequestReplacement(count), true);
  }
  assert.equal(canRequestReplacement(MAX_REPLACEMENTS_PER_SESSION), false);
  assert.equal(canRequestReplacement(MAX_REPLACEMENTS_PER_SESSION + 1), false);
});

test('two immediate replacement attempts for one visible place transition only once', () => {
  const initial: ReplacementTransitionState = {
    rejectedPlaceIds: [],
    replacementCount: 0,
    inFlightRecommendationId: null,
  };
  const first = beginReplacementTransition(initial, 'visible-place');
  assert.equal(first.kind, 'replace');
  const second = beginReplacementTransition(first.state, 'visible-place');

  assert.equal(second.kind, 'ignored');
  assert.deepEqual(second.state.rejectedPlaceIds, ['visible-place']);
  assert.equal(second.state.replacementCount, 1);
  if (first.kind === 'replace') assert.equal(first.nextRankPosition, 2);
});

test('replacement transitions clamp count and persisted rank to the configured limit', () => {
  let state: ReplacementTransitionState = {
    rejectedPlaceIds: [],
    replacementCount: 0,
    inFlightRecommendationId: null,
  };
  const persistedRanks: number[] = [];

  for (let attempt = 0; attempt < MAX_REPLACEMENTS_PER_SESSION + 2; attempt += 1) {
    state = { ...state, inFlightRecommendationId: null };
    const transition = beginReplacementTransition(state, `place-${attempt}`);
    state = transition.state;
    if (transition.kind === 'replace') persistedRanks.push(transition.nextRankPosition);
  }

  assert.equal(state.replacementCount, MAX_REPLACEMENTS_PER_SESSION);
  assert.ok(
    persistedRanks.every((rank) => rank <= MAX_REPLACEMENTS_PER_SESSION + 1),
  );
});

test('initial choice plus every allowed replacement remains unique', () => {
  const rejectedPlaceIds: string[] = [];
  for (let attempt = 0; attempt <= MAX_REPLACEMENTS_PER_SESSION; attempt += 1) {
    const result = makeRecommendation(
      ADELAIDE_PLACES,
      contextFor('', { rejectedPlaceIds: [...rejectedPlaceIds] }),
      () => 0,
    );
    assert.ok(result);
    assert.equal(rejectedPlaceIds.includes(result.place.id), false);
    rejectedPlaceIds.push(result.place.id);
  }
  assert.equal(rejectedPlaceIds.length, MAX_REPLACEMENTS_PER_SESSION + 1);
  assert.equal(new Set(rejectedPlaceIds).size, rejectedPlaceIds.length);
});

test('quality confidence prevents one review from outranking substantial evidence at the same rating', () => {
  const oneReview = qualityScore({ ...baseCandidate, rating: 5, reviewCount: 1 });
  const manyReviews = qualityScore({ ...baseCandidate, rating: 5, reviewCount: 1_000 });
  assert.ok(manyReviews > oneReview);
});

test('mock provider requests retain only radius and limit semantics', () => {
  const request = createCandidateSearchRequest({
    radiusMeters: 99_000,
    limit: 500,
  });
  assert.deepEqual(Object.keys(request).sort(), ['limit', 'radiusMeters']);
  assert.equal(request.radiusMeters, 50_000);
  assert.equal(request.limit, 50);
  assert.throws(
    () =>
      createCandidateSearchRequest({
        radiusMeters: Number.NaN,
      }),
    /radius must be a finite number/,
  );
  assert.throws(
    () =>
      createCandidateSearchRequest({
        radiusMeters: 1_000,
        limit: Number.NaN,
      }),
    /limit must be a finite number/,
  );
});

test('Do-flow mock provider entry point applies both retained request properties', async () => {
  const radiusBound = await mockCandidateProvider.search(
    createCandidateSearchRequest({
      radiusMeters: 2_000,
      limit: 50,
    }),
  );
  const limitBound = await mockCandidateProvider.search(
    createCandidateSearchRequest({
      radiusMeters: 50_000,
      limit: 3,
    }),
  );
  assert.equal(radiusBound.provider, 'mock');
  assert.ok(radiusBound.candidates.every((candidate) => candidate.distanceKm! <= 2));
  assert.equal(limitBound.candidates.length, 3);
  assert.match(radiusBound.warnings[0] ?? '', /not live provider availability/);
});

test('reveal projection removes engine-only fields at runtime', () => {
  const recommendation = makeRecommendation(
    ADELAIDE_PLACES,
    contextFor('culture'),
    () => 0,
  );
  assert.ok(recommendation);
  const reveal = projectRecommendationReveal(recommendation);

  assert.deepEqual(Object.keys(reveal).sort(), ['place', 'reason']);
  for (const key of [
    'score',
    'scoreComponents',
    'intentMatchScore',
    'noveltyScore',
    'diagnostics',
  ]) {
    assert.equal(key in reveal, false, key);
  }
});
