import assert from 'node:assert/strict';
import test from 'node:test';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import { DEFAULT_DISCOVERY_FILTERS } from '../src/features/discovery/options';
import {
  makeRecommendation,
  type RecommendationContext,
} from '../src/features/recommendations/engine';
import { validateFinalRecommendation } from '../src/features/recommendations/eligibility';
import type { EventCandidate } from '../src/types/place';

const decisionNow = new Date('2020-01-01T00:00:00.000Z');
const eventEndsAt = '2020-01-01T02:30:00.000Z';
const requestedDateTime = decisionNow.toISOString();
const filters = {
  ...DEFAULT_DISCOVERY_FILTERS,
  timeMode: 'NOW' as const,
  requestedDateTime,
  location: {
    mode: 'current' as const,
    label: 'Current location' as const,
    timeZone: 'Australia/Adelaide',
  },
};

const event: EventCandidate = {
  id: 'fixed-clock-event',
  providerId: 'fixed-clock-event',
  provider: 'ticketmaster',
  source: 'ticketmaster_discovery_api',
  sourceType: 'ticketing',
  kind: 'EVENT',
  name: 'Fixed-clock event',
  category: 'Event',
  tags: ['event'],
  latitude: -34.9285,
  longitude: 138.6007,
  distanceKm: 1,
  startsAt: '2020-01-01T00:30:00.000Z',
  endsAt: eventEndsAt,
  timeZone: 'Australia/Adelaide',
  attendanceMode: 'FIXED_START',
  eventStatus: 'onsale',
  opportunityScarcity: 0.8,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
};

const context = (): RecommendationContext => ({
  discoveryIntent: createDiscoveryIntent('', filters),
  interests: [],
  maximumDistanceKm: 20,
  availableMinutes: 180,
  requestedDateTime,
  timeZone: 'Australia/Adelaide',
  timeMode: 'NOW',
  partySize: 'two',
  rejectedPlaceIds: [],
  recentRecommendations: [],
  evidenceObservedAt: requestedDateTime,
});

test('an event valid at the supplied decision time survives a later machine clock', () => {
  assert.ok(Date.now() > Date.parse(eventEndsAt));
  const recommendation = makeRecommendation([event], context(), () => 0, decisionNow);
  assert.equal(recommendation?.place.id, event.id);
});

test('the same event is rejected when the supplied decision time is after its verified end', () => {
  const afterEvent = new Date('2020-01-01T02:30:00.001Z');
  assert.equal(makeRecommendation([event], context(), () => 0, afterEvent), undefined);
});

test('hard filtering and custom final validation share one decision timestamp', () => {
  let finalContextNow: Date | undefined;
  let finalArgumentNow: Date | undefined;
  const recommendation = makeRecommendation(
    [event],
    context(),
    () => 0,
    (candidate, eligibilityContext, now) => {
      finalContextNow = eligibilityContext.now;
      finalArgumentNow = now;
      return validateFinalRecommendation(candidate, eligibilityContext, now);
    },
    decisionNow,
  );

  assert.equal(recommendation?.place.id, event.id);
  assert.equal(finalContextNow, decisionNow);
  assert.equal(finalArgumentNow, decisionNow);
});
