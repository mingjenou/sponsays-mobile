import assert from 'node:assert/strict';
import test from 'node:test';
import { createDiscoveryIntent } from '@/src/features/discovery/intent';
import { DEFAULT_DISCOVERY_FILTERS } from '@/src/features/discovery/options';
import { buildAroundMePlannedExperience } from '@/src/features/planned/aroundMePlanning';
import { beginAroundMeAcceptance } from '@/src/features/planned/aroundMeAcceptance';
import { makeRecommendation } from '@/src/features/recommendations/engine';
import { ADELAIDE_PLACES } from '@/src/mocks/places';
import type { PlannedExperience } from '@/src/features/planned/types';

test('live founder journey keeps one exact recommendation local-first through authenticated acceptance', async () => {
  const filters = {
    ...DEFAULT_DISCOVERY_FILTERS,
    timeMode: 'FUTURE' as const,
    requestedLocalDate: '2030-08-23',
    requestedLocalTime: '19:00',
    requestedDateTime: '2030-08-23T09:30:00.000Z',
  };
  const recommendation = makeRecommendation(
    ADELAIDE_PLACES,
    {
      discoveryIntent: createDiscoveryIntent('visit Adelaide Himeji Garden', filters),
      interests: [],
      maximumDistanceKm: 15,
      requestedDateTime: filters.requestedDateTime,
      timeZone: filters.location.timeZone,
      timeMode: filters.timeMode,
      partySize: filters.partySize,
      rejectedPlaceIds: [],
    },
    () => 0.35,
    undefined,
    new Date('2030-08-22T09:30:00.000Z'),
  );
  assert.ok(recommendation);
  assert.equal(recommendation.place.id, 'himeji-garden');

  const plan = buildAroundMePlannedExperience(
    recommendation.place,
    {
      dateKey: filters.requestedLocalDate,
      timeKey: filters.requestedLocalTime,
      requestedDateTime: filters.requestedDateTime,
    },
    filters.location.timeZone,
    `live-${recommendation.place.id}`,
  );
  const cached: PlannedExperience[] = [];
  let authenticatedWrites = 0;
  const accepted = beginAroundMeAcceptance(plan, 'user-1', {
    cache: (value) => cached.push(value),
    saveAuthenticated: async (value, userId) => {
      authenticatedWrites += 1;
      return { authenticated: true, error: null, data: {
        ...value, userId,
        createdAt: '2030-08-22T09:30:00.000Z', updatedAt: '2030-08-22T09:30:00.000Z',
      } };
    },
    now: () => '2030-08-22T09:30:00.000Z',
  });

  assert.equal(cached.length, 1, 'I’M IN updates local journey state before persistence settles');
  assert.equal(accepted.acceptedPlan.id, `live-${recommendation.place.id}`);
  assert.equal(accepted.acceptedPlan.userId, 'user-1');
  assert.equal(await accepted.persistence, 'saved-to-account');
  assert.equal(authenticatedWrites, 1);
  assert.equal(cached.length, 2, 'the authenticated record refreshes the same planned detail');
  assert.equal(cached[1]?.id, accepted.acceptedPlan.id);
});
