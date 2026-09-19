import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  COMPLETED_REVISIT_FREQUENCY,
  selectOccasionalRevisitIdentity,
  type CompletedExperienceHistoryEntry,
} from '../src/features/recommendations/completedExperiencePolicy';
import {
  evaluateCandidateEligibility,
  type EligibilityContext,
} from '../src/features/recommendations/eligibility';
import type { PlaceCandidate } from '../src/types/place';

const place: PlaceCandidate = {
  id: 'museum-id',
  providerId: 'museum-id',
  provider: 'google_places',
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: 'Local Museum',
  primaryType: 'museum',
  types: ['museum'],
  latitude: -34.928,
  longitude: 138.601,
  distanceKm: 0.5,
  isOpen: true,
  regularOpeningPeriods: [{ open: { day: 0, hour: 0, minute: 0 } }],
  tags: ['museum'],
};

const completed: CompletedExperienceHistoryEntry = {
  provider: 'google_places',
  providerId: 'museum-id',
  candidateKind: 'PLACE',
  completedAt: '2030-08-01T00:00:00.000Z',
};

const context = (revisitCompletedProviderIdentity?: string): EligibilityContext => ({
  locationMode: 'CURRENT',
  searchCenter: { latitude: -34.9285, longitude: 138.6007 },
  timeZone: 'Australia/Adelaide',
  requestedDateTime: '2030-08-20T01:30:00.000Z',
  timeMode: 'NOW',
  availabilityMinutes: 180,
  maximumDistanceKm: 20,
  query: '',
  rejectedPlaceIds: [],
  recentRecommendations: [],
  completedExperiences: [completed],
  revisitCompletedProviderIdentity,
  now: new Date('2030-08-20T01:30:00.000Z'),
});

test('completed exact identities are hard excluded from the normal recommendation pool', () => {
  const decision = evaluateCandidateEligibility(place, context());
  assert.equal(decision.eligible, false);
  assert.ok(decision.reasons.includes('ALREADY_COMPLETED'));
});

test('a bounded revisit identity removes only the history exclusion', () => {
  const decision = evaluateCandidateEligibility(place, context('google_places:museum-id'));
  assert.equal(decision.eligible, true);
  assert.equal(decision.reasons.includes('ALREADY_COMPLETED'), false);
});

test('occasional revisit selection is deterministic and opens no more than one exact identity', () => {
  assert.equal(COMPLETED_REVISIT_FREQUENCY, 10);
  const history = [
    completed,
    { ...completed, providerId: 'gallery-id', completedAt: '2030-08-02T00:00:00.000Z' },
  ];
  const seed = Array.from({ length: 100 }, (_, index) => `user:city:day:${index}`)
    .find((candidate) => selectOccasionalRevisitIdentity(history, candidate));
  assert.ok(seed);
  const first = selectOccasionalRevisitIdentity(history, seed!);
  const second = selectOccasionalRevisitIdentity(history, seed!);
  assert.equal(first, second);
  assert.ok(first === 'google_places:museum-id' || first === 'google_places:gallery-id');
});

test('completed history uses the existing authenticated RLS table without a write or migration', async () => {
  const source = await readFile('src/features/memories/completedExperienceService.ts', 'utf8');
  assert.match(source, /from\('planned_experiences'\)/);
  assert.match(source, /\.eq\('user_id', context\.user\.id\)/);
  assert.match(source, /\.eq\('status', 'completed'\)/);
  assert.doesNotMatch(source, /insert\(|upsert\(|update\(|delete\(/);
});
