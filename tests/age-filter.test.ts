import assert from 'node:assert/strict';
import test from 'node:test';
import { isCandidateAgeAppropriate } from '../src/features/discovery/ageSuitability';
import { createDoDiscoveryContext } from '../src/features/discovery/context';
import { formatDiscoveryFilterSummary } from '../src/features/discovery/intent';
import { AGE_OPTIONS, createDefaultDiscoveryFilters } from '../src/features/discovery/options';
import { buildSurpriseProviderIntent } from '../src/features/discovery/surpriseDiscovery';
import { evaluateCandidateEligibility, type EligibilityContext } from '../src/features/recommendations/eligibility';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const now = new Date('2030-08-20T01:30:00.000Z');

const place = (primaryType: string, name = primaryType): PlaceCandidate => ({
  id: primaryType,
  providerId: primaryType,
  provider: 'google_places',
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name,
  primaryType,
  types: [primaryType],
  latitude: -34.9285,
  longitude: 138.6007,
  isOpen: true,
  regularOpeningPeriods: [{ open: { day: 0, hour: 0, minute: 0 } }],
  tags: [primaryType],
});

const adultOnlyEvent: EventCandidate = {
  id: 'event-18-plus',
  providerId: 'event-18-plus',
  provider: 'ticketmaster',
  source: 'ticketmaster_discovery_api',
  sourceType: 'ticketing',
  kind: 'EVENT',
  name: 'Provider-classified event',
  eventGenre: 'Music',
  tags: ['18+'],
  latitude: -34.9285,
  longitude: 138.6007,
  startsAt: '2030-08-20T02:00:00.000Z',
  endsAt: '2030-08-20T04:00:00.000Z',
  timeZone: 'Australia/Adelaide',
  eventStatus: 'onsale',
  attendanceMode: 'FIXED_START',
  opportunityScarcity: 0.8,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
};

const context = (age: EligibilityContext['age']): EligibilityContext => ({
  locationMode: 'CURRENT',
  searchCenter: { latitude: -34.9285, longitude: 138.6007 },
  timeZone: 'Australia/Adelaide',
  requestedDateTime: now.toISOString(),
  timeMode: 'NOW',
  availabilityMinutes: 180,
  maximumDistanceKm: 20,
  age,
  query: '',
  rejectedPlaceIds: [],
  recentRecommendations: [],
  evidenceObservedAt: now.toISOString(),
  now,
});

test('Age defaults to Any and presents numerical age groups in UI copy', () => {
  const filters = createDefaultDiscoveryFilters(now);
  assert.equal(filters.age, 'any');
  assert.deepEqual(AGE_OPTIONS.map(({ label }) => label), ['Any', '0–12', '13–17', '18+']);
  assert.doesNotMatch(AGE_OPTIONS.map(({ label }) => label).join(' '), /Kids|Teens|Adults/);
  assert.equal(formatDiscoveryFilterSummary(filters, now).match(/\bAny\b/g)?.length, 1);
  assert.match(formatDiscoveryFilterSummary({ ...filters, age: 'kids' }, now), /Any · 0–12$/);
  assert.match(formatDiscoveryFilterSummary({ ...filters, age: 'teens' }, now), /Any · 13–17$/);
  assert.match(formatDiscoveryFilterSummary({ ...filters, age: 'adults' }, now), /Any · 18\+$/);
});

test('minor age selections hard-exclude provider-evidenced adult-only places and events', () => {
  for (const age of ['kids', 'teens'] as const) {
    const barDecision = evaluateCandidateEligibility(place('bar'), context(age));
    assert.equal(barDecision.eligible, false);
    assert.ok(barDecision.reasons.includes('AGE_INAPPROPRIATE'));
    assert.equal(isCandidateAgeAppropriate(adultOnlyEvent, age), false);
  }
});

test('Any and 18+ retain the otherwise-eligible supply', () => {
  for (const age of ['any', 'adults'] as const) {
    const decision = evaluateCandidateEligibility(place('bar'), context(age));
    assert.equal(decision.eligible, true);
    assert.ok(!decision.reasons.includes('AGE_INAPPROPRIATE'));
    assert.equal(isCandidateAgeAppropriate(adultOnlyEvent, age), true);
  }
});

test('age suitability does not infer a restriction from venue marketing copy', () => {
  const museum = place('museum', 'Adults only in the venue name');
  assert.equal(isCandidateAgeAppropriate(museum, 'kids'), true);
});

test('blank-query provider intent favors the selected age while Any adds no age wording', () => {
  const filters = createDefaultDiscoveryFilters(now);
  const base = {
    mode: 'current' as const,
    latitude: -34.9285,
    longitude: 138.6007,
    label: 'Current location',
    timeZone: 'Australia/Adelaide',
    source: 'device' as const,
  };
  const anyContext = createDoDiscoveryContext(base, '', filters);
  const kidsContext = createDoDiscoveryContext(base, '', { ...filters, age: 'kids' });
  const teensContext = createDoDiscoveryContext(base, '', { ...filters, age: 'teens' });
  const adultsContext = createDoDiscoveryContext(base, '', { ...filters, age: 'adults' });
  assert.ok(anyContext && kidsContext && teensContext && adultsContext);
  assert.doesNotMatch(buildSurpriseProviderIntent(anyContext), /children|teen|adult friendly/i);
  assert.match(buildSurpriseProviderIntent(kidsContext), /suitable for children/i);
  assert.match(buildSurpriseProviderIntent(teensContext), /teen friendly/i);
  assert.match(buildSurpriseProviderIntent(adultsContext), /adult friendly/i);
});
