import assert from 'node:assert/strict';
import test from 'node:test';
import { createRecommendationPersistenceCoordinator } from '../src/features/recommendations/persistenceLifecycle';

const createHarness = (initialUserId = 'user-a') => {
  let activeUserId: string | null = initialUserId;
  const writes: string[] = [];
  const coordinator = createRecommendationPersistenceCoordinator({
    getActiveUserId: () => activeUserId,
  });
  return {
    coordinator,
    writes,
    setActiveUserId: (userId: string | null) => { activeUserId = userId; },
    commitShown: (label: string, userId = initialUserId) => coordinator.commitShownRecommendation(
      userId,
      {
        createSession: async (expectedUserId) => {
          writes.push(`session:${label}:${expectedUserId}`);
          return true;
        },
        persistShownRecommendation: async (expectedUserId) => {
          writes.push(`shown:${label}:${expectedUserId}`);
          return true;
        },
      },
    ),
  };
};

test('rapid rejection preserves session, shown, rejection ordering', async () => {
  const harness = createHarness();
  const shown = harness.commitShown('choice');
  const rejection = harness.coordinator.enqueueCommittedOperation('user-a', async (expectedUserId) => {
    harness.writes.push(`rejected:choice:${expectedUserId}`);
  });
  await Promise.all([shown, rejection]);
  assert.deepEqual(harness.writes, [
    'session:choice:user-a',
    'shown:choice:user-a',
    'rejected:choice:user-a',
  ]);
});

test('rapid acceptance preserves shown persistence before acceptance', async () => {
  const harness = createHarness();
  const shown = harness.commitShown('choice');
  const acceptance = harness.coordinator.enqueueCommittedOperation('user-a', async (expectedUserId) => {
    harness.writes.push(`accepted:choice:${expectedUserId}`);
  });
  await Promise.all([shown, acceptance]);
  assert.deepEqual(harness.writes, [
    'session:choice:user-a',
    'shown:choice:user-a',
    'accepted:choice:user-a',
  ]);
});

test('queued work cannot cross authentication identities', async () => {
  const harness = createHarness();
  const oldShown = harness.commitShown('old-user', 'user-a');
  harness.setActiveUserId('user-b');
  const newWrite = harness.coordinator.enqueueCommittedOperation('user-b', async (expectedUserId) => {
    harness.writes.push(`new-user-write:${expectedUserId}`);
  });
  assert.equal(await oldShown, undefined);
  await newWrite;
  assert.deepEqual(harness.writes, ['new-user-write:user-b']);
});

test('committed persistence is non-blocking to the reveal owner', async () => {
  const harness = createHarness();
  let release!: () => void;
  const remote = new Promise<void>((resolve) => { release = resolve; });
  const pending = harness.coordinator.enqueueCommittedOperation('user-a', async () => {
    await remote;
    harness.writes.push('finished');
  });
  assert.deepEqual(harness.writes, []);
  release();
  await pending;
  assert.deepEqual(harness.writes, ['finished']);
});
