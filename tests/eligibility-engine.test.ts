import assert from 'node:assert/strict';
import test from 'node:test';
import { createDoDiscoveryContext, createMapViewportDiscoveryContext } from '../src/features/discovery/context';
import { resolveZonedDateTime } from '../src/features/discovery/zonedWhen';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import { DEFAULT_DISCOVERY_FILTERS } from '../src/features/discovery/options';
import { assessDistanceOnlyArrivalFeasibility } from '../src/features/discovery/routeIntelligence';
import {
  buildEligibleCandidatePool,
  createEligibilityContextFromDiscovery,
  evaluateCandidateEligibility,
  isEligibilityEvidenceStale,
  validateFinalRecommendation,
  type EligibilityContext,
} from '../src/features/recommendations/eligibility';
import { getEmptySurpriseSamplingDistribution } from '../src/features/recommendations/engine/sampling';
import { createRecommendationHistoryEntry } from '../src/features/recommendations/recommendationHistory';
import type { ScoredCandidate } from '../src/features/recommendations/engine/types';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const ADELAIDE = { latitude: -34.9285, longitude: 138.6007 };
const TWENTY_FOUR_HOURS = [{ open: { day: 0, hour: 0, minute: 0 } }];
const overnight = [{
  open: { day: 1, hour: 17, minute: 0 },
  close: { day: 2, hour: 4, minute: 0 },
}];

const place = (
  id: string,
  primaryType: string,
  distanceKm: number,
  regularOpeningPeriods = TWENTY_FOUR_HOURS,
): PlaceCandidate => ({
  id,
  provider: 'google_places',
  providerId: id,
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: id,
  primaryType,
  types: [primaryType],
  latitude: ADELAIDE.latitude + distanceKm / 111,
  longitude: ADELAIDE.longitude,
  distanceKm,
  isOpen: true,
  regularOpeningPeriods,
  tags: [primaryType.replaceAll('_', ' ')],
});

const localRequest = (
  dateKey: string,
  timeKey: string,
  timeZone = 'Australia/Adelaide',
): string => resolveZonedDateTime(dateKey, timeKey, timeZone);

const eligibilityContext = ({
  requestedDateTime = localRequest('2030-08-20', '02:00'),
  timeZone = 'Australia/Adelaide',
  query = '',
  locationMode = 'CURRENT' as const,
  searchCenter = ADELAIDE,
  now,
}: Partial<EligibilityContext> = {}): EligibilityContext => ({
  locationMode,
  searchCenter,
  timeZone,
  requestedDateTime,
  timeMode: 'NOW',
  availabilityMinutes: 180,
  maximumDistanceKm: 20,
  query,
  rejectedPlaceIds: [],
  recentRecommendations: [],
  evidenceObservedAt: requestedDateTime,
  now: now ?? new Date(requestedDateTime),
});

test('2 AM Empty Surprise applies explicit hard eligibility reasons', () => {
  const candidates = {
    bakery: place('bakery', 'bakery', 1.2),
    karaoke: place('karaoke', 'karaoke_bar', 2, overnight),
    restaurant: place('restaurant', 'restaurant', 0.7, overnight),
    bar: place('bar', 'bar', 0.6, overnight),
    arcade: place('arcade', 'video_arcade', 3, overnight),
    beach: place('beach', 'beach', 1),
    hike: place('hike', 'hiking_area', 0.8),
    supermarket: place('supermarket', 'supermarket', 0.2),
    airport: place('airport', 'airport', 5),
  };
  const context = eligibilityContext();
  for (const candidate of [candidates.bakery, candidates.karaoke, candidates.restaurant, candidates.bar, candidates.arcade]) {
    assert.equal(evaluateCandidateEligibility(candidate, context).eligible, true, candidate.id);
  }
  for (const candidate of [candidates.beach, candidates.hike]) {
    const decision = evaluateCandidateEligibility(candidate, context);
    assert.equal(decision.eligible, false, candidate.id);
    assert.ok(decision.reasons.includes('TEMPORALLY_UNSUITABLE'), candidate.id);
  }
  for (const candidate of [candidates.supermarket, candidates.airport]) {
    const decision = evaluateCandidateEligibility(candidate, context);
    assert.equal(decision.eligible, false, candidate.id);
    assert.ok(decision.reasons.includes('NON_EXPERIENTIAL'), candidate.id);
  }
});

test('daytime keeps valid outdoor and indoor experiences eligible', () => {
  const context = eligibilityContext({ requestedDateTime: localRequest('2030-08-20', '11:00') });
  const candidates = [
    place('hike', 'hiking_area', 1),
    place('beach', 'beach', 1),
    place('museum', 'museum', 1),
    place('bakery', 'bakery', 1),
    place('cafe', 'cafe', 1),
    place('activity', 'amusement_center', 1),
  ];
  candidates.forEach((candidate) => {
    assert.equal(evaluateCandidateEligibility(candidate, context).eligible, true, candidate.id);
  });
});

test('explicit beach intent at 2 AM bypasses only the Empty Surprise temporal rule', () => {
  const decision = evaluateCandidateEligibility(place('beach', 'beach', 1), eligibilityContext({ query: 'beach' }));
  assert.equal(decision.eligible, true);
  assert.ok(!decision.reasons.includes('TEMPORALLY_UNSUITABLE'));
});

test('an unrelated typed query does not recover an overnight outdoor candidate', () => {
  const decision = evaluateCandidateEligibility(place('beach', 'beach', 1), eligibilityContext({ query: 'food' }));
  assert.equal(decision.eligible, false);
  assert.ok(decision.reasons.includes('TEMPORALLY_UNSUITABLE'));
});

test('Around Me and Surprise Me share 24-hour core eligibility', () => {
  const bakery = place('bakery', 'bakery', 1.2);
  const requestedDateTime = localRequest('2030-08-20', '02:00');
  const filters = {
    ...DEFAULT_DISCOVERY_FILTERS,
    timeMode: 'NOW' as const,
    requestedDateTime,
    location: { mode: 'current' as const, label: 'Current location' as const, timeZone: 'Australia/Adelaide' },
  };
  const current = createDoDiscoveryContext({
    mode: 'current', ...ADELAIDE, label: 'Current location', timeZone: 'Australia/Adelaide', source: 'device',
  }, '', filters)!;
  const map = createMapViewportDiscoveryContext({
    mode: 'map_viewport',
    ...ADELAIDE,
    label: 'Map viewport',
    timeZone: 'Australia/Adelaide',
    source: 'map_viewport',
  }, requestedDateTime)!;
  const options = { maximumDistanceKm: 20, availabilityMinutes: 180, now: new Date(requestedDateTime) };
  assert.equal(evaluateCandidateEligibility(bakery, createEligibilityContextFromDiscovery(current, options)).eligible, true);
  assert.equal(evaluateCandidateEligibility(bakery, createEligibilityContextFromDiscovery(map, options)).eligible, true);
});

test('a 24-hour bakery receives meaningful but bounded Empty Surprise probability', () => {
  const candidates = [
    place('bakery', 'bakery', 1.2),
    place('karaoke', 'karaoke_bar', 2),
    place('restaurant', 'restaurant', 1),
    place('bar', 'bar', 1),
    place('arcade', 'video_arcade', 2),
    place('cinema', 'movie_theater', 2),
    place('museum', 'museum', 2),
    place('attraction', 'tourist_attraction', 2),
  ];
  const scored: ScoredCandidate[] = candidates.map((candidate, index) => ({
    place: candidate,
    score: 0.72 + index * 0.01,
    intentMatchScore: 0,
    noveltyScore: 0.5,
  }));
  const distribution = getEmptySurpriseSamplingDistribution(scored);
  const bakery = distribution.find((entry) => entry.candidate.place.providerId === 'bakery');
  assert.ok(bakery);
  assert.ok(bakery.probability >= 0.02, `bakery probability ${bakery.probability}`);
  assert.ok(Math.max(...distribution.map((entry) => entry.probability)) <= 0.24 + Number.EPSILON);
  assert.ok(Math.abs(distribution.reduce((sum, entry) => sum + entry.probability, 0) - 1) < 1e-9);
});

test('candidate pool normalizes provider identities and records reason diagnostics', () => {
  const bakery = place('bakery', 'bakery', 1);
  const supermarket = place('supermarket', 'supermarket', 1);
  const pool = buildEligibleCandidatePool([bakery, { ...bakery }, supermarket], eligibilityContext());
  assert.equal(pool.diagnostics.rawCandidateCount, 3);
  assert.equal(pool.diagnostics.normalizedCandidateCount, 2);
  assert.equal(pool.diagnostics.uniqueProviderIdCount, 2);
  assert.equal(pool.diagnostics.eligibleCandidateCount, 1);
  assert.equal(pool.diagnostics.reasonCounts.NON_EXPERIENTIAL, 1);
});

test('London destination eligibility uses London local time, not the Adelaide device timezone', () => {
  const requestedDateTime = localRequest('2030-08-20', '02:00', 'Europe/London');
  const beach = { ...place('london-beach', 'beach', 1), latitude: 51.5074, longitude: -0.1278 };
  const decision = evaluateCandidateEligibility(beach, eligibilityContext({
    locationMode: 'DESTINATION',
    searchCenter: { latitude: 51.5074, longitude: -0.1278 },
    timeZone: 'Europe/London',
    requestedDateTime,
  }));
  assert.equal(decision.temporalSuitability?.band, 'OVERNIGHT');
  assert.ok(decision.reasons.includes('TEMPORALLY_UNSUITABLE'));
});

test('Melbourne destination rejects an Adelaide candidate without a current-location fallback', () => {
  const melbourneContext = eligibilityContext({
    locationMode: 'DESTINATION',
    searchCenter: { latitude: -37.8136, longitude: 144.9631 },
    timeZone: 'Australia/Melbourne',
    requestedDateTime: localRequest('2030-08-20', '11:00', 'Australia/Melbourne'),
  });
  const decision = evaluateCandidateEligibility(place('adelaide-bakery', 'bakery', 1), melbourneContext);
  assert.equal(decision.eligible, false);
  assert.ok(decision.reasons.includes('OUTSIDE_LOCATION_CONTEXT'));
});

test('distance-only arrival foundation rejects only clear bounds and invents no travel time', () => {
  const uncertain = assessDistanceOnlyArrivalFeasibility({ distanceKm: 3, maximumDistanceKm: 20, availableMinutes: 60 });
  assert.equal(uncertain.feasible, true);
  assert.equal(uncertain.estimatedTravelMinutes, undefined);
  assert.equal(uncertain.arrivalAt, undefined);
  const infeasible = assessDistanceOnlyArrivalFeasibility({ distanceKm: 13, maximumDistanceKm: 20, availableMinutes: 60 });
  assert.equal(infeasible.feasible, false);
});

test('final recommendation gate rejects shown, changed, and stale candidates', () => {
  const now = new Date(localRequest('2030-08-20', '02:00'));
  const bakery = place('bakery', 'bakery', 1);
  const shownContext = {
    ...eligibilityContext({ now }),
    recentRecommendations: [createRecommendationHistoryEntry(bakery)],
  };
  assert.ok(validateFinalRecommendation(bakery, shownContext, now).reasons.includes('ALREADY_SHOWN'));

  const closed = { ...bakery, isOpen: false };
  assert.ok(validateFinalRecommendation(closed, eligibilityContext({ now }), now).reasons.includes('CLOSED'));

  const staleContext = {
    ...eligibilityContext({ now }),
    evidenceObservedAt: new Date(now.getTime() - 11 * 60_000).toISOString(),
  };
  assert.ok(validateFinalRecommendation(bakery, staleContext, now).reasons.includes('PROVIDER_UNVERIFIED'));
});

test('final recommendation validation preserves the eligibility decision instant', () => {
  const now = new Date('2030-08-20T01:00:00.000Z');
  const candidate: EventCandidate = {
    id: 'decision-instant-event',
    provider: 'ticketmaster',
    providerId: 'decision-instant-event',
    source: 'ticketmaster_discovery_api',
    sourceType: 'ticketing',
    kind: 'EVENT',
    name: 'Decision instant event',
    category: 'Event',
    tags: ['event'],
    latitude: ADELAIDE.latitude,
    longitude: ADELAIDE.longitude,
    startsAt: new Date(now.getTime() + 30 * 60_000).toISOString(),
    endsAt: new Date(now.getTime() + 150 * 60_000).toISOString(),
    timeZone: 'Australia/Adelaide',
    attendanceMode: 'FIXED_START',
    eventStatus: 'onsale',
    opportunityScarcity: 0.8,
    verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
  };
  const context = eligibilityContext({
    requestedDateTime: now.toISOString(),
    now,
  });

  assert.equal(evaluateCandidateEligibility(candidate, context).eligible, true);
  assert.equal(validateFinalRecommendation(candidate, context).eligible, true);

  const afterExpiry = new Date(now.getTime() + 180 * 60_000);
  const expiredContext = { ...context, now: afterExpiry };
  assert.ok(evaluateCandidateEligibility(candidate, expiredContext).reasons.includes('EXPIRED'));
  assert.ok(validateFinalRecommendation(candidate, expiredContext).reasons.includes('EXPIRED'));
});

test('central eligibility fails closed when the decision clock is invalid', () => {
  const context = eligibilityContext({ now: new Date(Number.NaN) });
  const decision = evaluateCandidateEligibility(place('invalid-clock', 'museum', 1), context);

  assert.equal(decision.eligible, false);
  assert.ok(decision.reasons.includes('PROVIDER_UNVERIFIED'));
});

test('eligibility evidence cannot be fresh when the decision clock is invalid', () => {
  assert.equal(
    isEligibilityEvidenceStale('2030-08-20T01:00:00.000Z', new Date(Number.NaN)),
    true,
  );
});

test('central eligibility keeps the authoritative search-mode context contract', () => {
  const requestedDateTime = localRequest('2030-08-20', '11:00');
  const filters = {
    ...DEFAULT_DISCOVERY_FILTERS,
    requestedDateTime,
    location: { mode: 'current' as const, label: 'Current location' as const, timeZone: 'Australia/Adelaide' },
  };
  const discovery = createDoDiscoveryContext({
    mode: 'current', ...ADELAIDE, label: 'Current location', timeZone: 'Australia/Adelaide', source: 'device',
  }, 'museum', filters)!;
  assert.equal(discovery.searchMode, 'TYPED_INTENT');
  assert.equal(createDiscoveryIntent('museum', filters).normalizedQuery, 'museum');
});
