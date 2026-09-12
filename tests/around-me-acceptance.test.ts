import assert from 'node:assert/strict';
import test from 'node:test';
import { beginAroundMeAcceptance } from '../src/features/planned/aroundMeAcceptance';
import type { NewPlannedExperience, PlannedExperience } from '../src/features/planned/types';

const plan: NewPlannedExperience = {
  id: '10000000-0000-4000-8000-000000000001', externalPlaceId: 'google-place',
  provider: 'google_places', candidateKind: 'PLACE', placeName: 'A calm place',
  plannedFor: '2030-08-29T09:30:00.000Z', status: 'planned', reminderOffsetMinutes: null,
};
const persistedPlan = (userId: string): PlannedExperience => ({
  ...plan, userId, createdAt: '2030-08-28T00:00:00.000Z', updatedAt: '2030-08-28T00:00:00.000Z',
});

test('Around Me acceptance is local-first and reports remote account failure truthfully', async () => {
  const cached: PlannedExperience[] = [];
  const acceptance = beginAroundMeAcceptance(plan, 'user-1', {
    cache: (value) => cached.push(value),
    saveAuthenticated: async () => ({
      authenticated: true,
      data: null,
      error: { code: 'request_failed', message: 'offline' },
    }),
    saveDemo: async () => assert.fail('authenticated acceptance must not use demo storage'),
    now: () => '2030-08-28T00:00:00.000Z',
  });
  assert.equal(cached[0]?.id, plan.id);
  assert.equal(acceptance.acceptedPlan.userId, 'user-1');
  assert.equal(await acceptance.persistence, 'available-locally');
  assert.equal(cached.length, 1);
});

test('successful account save retains expected-user ordering', async () => {
  const expectedUsers: string[] = [];
  const acceptance = beginAroundMeAcceptance(plan, 'user-1', {
    cache: () => undefined,
    saveAuthenticated: async (_value, expectedUserId) => {
      expectedUsers.push(expectedUserId);
      return { authenticated: true, error: null, data: persistedPlan(expectedUserId) };
    },
    saveDemo: async () => assert.fail('authenticated acceptance must not use demo storage'),
  });
  assert.equal(await acceptance.persistence, 'saved-to-account');
  assert.deepEqual(expectedUsers, ['user-1']);
});

test('demo acceptance never invokes authenticated persistence', async () => {
  let remoteWrites = 0;
  let demoWrites = 0;
  const acceptance = beginAroundMeAcceptance(plan, null, {
    cache: () => undefined,
    saveAuthenticated: async () => {
      remoteWrites += 1;
      return { authenticated: false, data: null, error: null };
    },
    saveDemo: async (value) => {
      demoWrites += 1;
      return { ...value, createdAt: '2030-08-28T00:00:00.000Z', updatedAt: '2030-08-28T00:00:00.000Z' };
    },
  });
  assert.equal(await acceptance.persistence, 'saved-on-device');
  assert.equal(remoteWrites, 0);
  assert.equal(demoWrites, 1);
});
