import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDecisionRequestLifecycle,
  type DecisionRequestScheduler,
} from '../src/features/recommendations/decisionRequestLifecycle';
import { createRecommendationPersistenceCoordinator } from '../src/features/recommendations/persistenceLifecycle';

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((next) => { resolve = next; });
  return { promise, resolve };
};

const fakeScheduler = () => {
  let nextHandle = 0;
  const callbacks = new Map<ReturnType<typeof setTimeout>, () => void>();
  const scheduler: DecisionRequestScheduler = {
    set: (callback) => {
      const handle = nextHandle as unknown as ReturnType<typeof setTimeout>;
      nextHandle += 1;
      callbacks.set(handle, callback);
      return handle;
    },
    clear: (handle) => { callbacks.delete(handle); },
  };
  return {
    scheduler,
    flush: () => {
      const pending = [...callbacks.values()];
      callbacks.clear();
      pending.forEach((callback) => callback());
    },
  };
};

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

const acquireThenScheduleReveal = async (
  lifecycle: ReturnType<typeof createDecisionRequestLifecycle>,
  acquisition: Promise<string>,
  onReveal: (value: string) => void,
) => {
  const requestId = lifecycle.begin();
  const result = await acquisition;
  if (!lifecycle.isCurrent(requestId)) return;
  lifecycle.schedule(requestId, 450, () => onReveal(result));
};

test('closing or changing filters before reveal queues no committed persistence', async () => {
  for (const cancellation of ['close during reveal timer', 'filter change during acquisition']) {
    const timers = fakeScheduler();
    const lifecycle = createDecisionRequestLifecycle(timers.scheduler);
    const acquisition = deferred<string>();
    const harness = createHarness();
    const request = acquireThenScheduleReveal(
      lifecycle,
      acquisition.promise,
      (label) => { void harness.commitShown(`${cancellation}:${label}`); },
    );

    if (cancellation === 'close during reveal timer') {
      acquisition.resolve('obsolete');
      await request;
      lifecycle.invalidate();
    } else {
      lifecycle.invalidate();
      acquisition.resolve('obsolete');
      await request;
    }
    timers.flush();
    await Promise.resolve();

    assert.deepEqual(harness.writes, []);
  }
});

test('a revealed recommendation persists after the next decision request begins', async () => {
  const timers = fakeScheduler();
  const lifecycle = createDecisionRequestLifecycle(timers.scheduler);
  const harness = createHarness();
  const requestId = lifecycle.begin();
  let persistence: Promise<boolean | undefined> | undefined;
  lifecycle.schedule(requestId, 450, () => {
    persistence = harness.commitShown('first');
  });

  timers.flush();
  lifecycle.begin();
  await persistence;

  assert.deepEqual(harness.writes, [
    'session:first:user-a',
    'shown:first:user-a',
  ]);
});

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

test('a newer acquisition can never persist an older unshown result', async () => {
  const timers = fakeScheduler();
  const lifecycle = createDecisionRequestLifecycle(timers.scheduler);
  const harness = createHarness();
  const older = deferred<string>();
  const newer = deferred<string>();
  const persistence: Promise<boolean | undefined>[] = [];
  const reveal = (label: string) => { persistence.push(harness.commitShown(label)); };
  const olderRequest = acquireThenScheduleReveal(lifecycle, older.promise, reveal);
  const newerRequest = acquireThenScheduleReveal(lifecycle, newer.promise, reveal);

  newer.resolve('newer');
  await newerRequest;
  older.resolve('older');
  await olderRequest;
  timers.flush();
  await Promise.all(persistence);

  assert.deepEqual(harness.writes, [
    'session:newer:user-a',
    'shown:newer:user-a',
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

test('an in-flight committed operation retains its captured user identity', async () => {
  const harness = createHarness();
  const started = deferred<void>();
  const finish = deferred<void>();
  const operation = harness.coordinator.enqueueCommittedOperation('user-a', async (expectedUserId) => {
    started.resolve();
    await finish.promise;
    harness.writes.push(`write:${expectedUserId}`);
  });

  await started.promise;
  harness.setActiveUserId('user-b');
  finish.resolve();
  await operation;

  assert.deepEqual(harness.writes, ['write:user-a']);
});
