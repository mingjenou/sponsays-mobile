import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { beginAroundMeAcceptance } from '../src/features/planned/aroundMeAcceptance';
import type { NewPlannedExperience, PlannedExperience } from '../src/features/planned/types';

const plan: NewPlannedExperience = {
  id: '10000000-0000-4000-8000-000000000001',
  externalPlaceId: 'google-place',
  provider: 'google_places',
  candidateKind: 'PLACE',
  placeName: 'A calm place',
  plannedFor: '2026-08-29T09:30:00.000Z',
  status: 'planned',
  reminderOffsetMinutes: null,
};

const persistedPlan = (userId: string): PlannedExperience => ({
  ...plan,
  userId,
  createdAt: '2026-08-28T00:00:00.000Z',
  updatedAt: '2026-08-28T00:00:00.000Z',
});

test('successful authenticated persistence retains saved-to-account behavior', async () => {
  const cached: PlannedExperience[] = [];
  const expectedUsers: string[] = [];
  const acceptance = beginAroundMeAcceptance(plan, 'user-1', {
    cache: (value) => cached.push(value),
    saveAuthenticated: async (_value, expectedUserId) => {
      expectedUsers.push(expectedUserId);
      return { authenticated: true, error: null, data: persistedPlan(expectedUserId) };
    },
    saveDemo: async () => assert.fail('authenticated acceptance must not use demo storage'),
    now: () => '2026-08-28T00:00:00.000Z',
  });
  assert.equal(acceptance.acceptedPlan.userId, 'user-1');
  assert.equal(await acceptance.persistence, 'saved-to-account');
  assert.deepEqual(expectedUsers, ['user-1']);
  assert.equal(cached.length, 2);
});

test('remote failure still completes acceptance locally without claiming account save', async () => {
  const cached: PlannedExperience[] = [];
  let finish!: (value: { authenticated: true; error: { code: 'request_failed'; message: string }; data: null }) => void;
  const remote = new Promise<{ authenticated: true; error: { code: 'request_failed'; message: string }; data: null }>((resolve) => { finish = resolve; });
  const acceptance = beginAroundMeAcceptance(plan, 'user-1', {
    cache: (value) => cached.push(value),
    saveAuthenticated: async () => remote,
    saveDemo: async () => assert.fail('authenticated acceptance must not use demo storage'),
    now: () => '2026-08-28T00:00:00.000Z',
  });
  assert.equal(cached[0]?.id, plan.id, 'the immediate journey must have a local plan before the network settles');
  finish({ authenticated: true, data: null, error: { code: 'request_failed', message: 'offline' } });
  assert.equal(await acceptance.persistence, 'available-locally');
  assert.equal(cached.length, 1);
});

test('demo and signed-out acceptance never writes to Supabase', async () => {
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
      return { ...value, createdAt: '2026-08-28T00:00:00.000Z', updatedAt: '2026-08-28T00:00:00.000Z' };
    },
  });
  assert.equal(await acceptance.persistence, 'saved-on-device');
  assert.equal(remoteWrites, 0);
  assert.equal(demoWrites, 1);
});

test('Around Me opens the accepted cached plan directly from its confirmation', async () => {
  const screen = await readFile('app/(tabs)/around-me.tsx', 'utf8');
  assert.match(screen, /pathname: '\/planned\/\[id\]'[\s\S]*id: plannedConfirmation\.id/);
  assert.match(screen, /accessibilityLabel="View accepted plan"/);
});
