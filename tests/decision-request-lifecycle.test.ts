import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDecisionRequestLifecycle,
  type DecisionRequestScheduler,
} from '../src/features/recommendations/decisionRequestLifecycle';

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
    pending: () => callbacks.size,
  };
};

const acquireAndReveal = async (
  lifecycle: ReturnType<typeof createDecisionRequestLifecycle>,
  acquisition: Promise<string>,
  reveals: string[],
) => {
  const requestId = lifecycle.begin();
  const result = await acquisition;
  if (!lifecycle.isCurrent(requestId)) return;
  lifecycle.schedule(requestId, 450, () => reveals.push(result));
};

test('closing during acquisition cannot reveal a recommendation', async () => {
  const timers = fakeScheduler();
  const lifecycle = createDecisionRequestLifecycle(timers.scheduler);
  const acquisition = deferred<string>();
  const reveals: string[] = [];
  const request = acquireAndReveal(lifecycle, acquisition.promise, reveals);
  lifecycle.invalidate();
  acquisition.resolve('obsolete');
  await request;
  timers.flush();
  assert.deepEqual(reveals, []);
});

test('changing filters during acquisition invalidates the obsolete result', async () => {
  const timers = fakeScheduler();
  const lifecycle = createDecisionRequestLifecycle(timers.scheduler);
  const acquisition = deferred<string>();
  const reveals: string[] = [];
  const request = acquireAndReveal(lifecycle, acquisition.promise, reveals);
  lifecycle.invalidate();
  acquisition.resolve('old filters');
  await request;
  timers.flush();
  assert.deepEqual(reveals, []);
});

test('a newer request wins when an older acquisition finishes later', async () => {
  const timers = fakeScheduler();
  const lifecycle = createDecisionRequestLifecycle(timers.scheduler);
  const older = deferred<string>();
  const newer = deferred<string>();
  const reveals: string[] = [];
  const olderRequest = acquireAndReveal(lifecycle, older.promise, reveals);
  const newerRequest = acquireAndReveal(lifecycle, newer.promise, reveals);
  newer.resolve('newer');
  await newerRequest;
  older.resolve('older');
  await olderRequest;
  timers.flush();
  assert.deepEqual(reveals, ['newer']);
});

test('an authentication-context change invalidates an earlier acquisition', async () => {
  const timers = fakeScheduler();
  const lifecycle = createDecisionRequestLifecycle(timers.scheduler);
  const acquisition = deferred<string>();
  const reveals: string[] = [];
  const request = acquireAndReveal(lifecycle, acquisition.promise, reveals);
  lifecycle.invalidate();
  acquisition.resolve('previous user');
  await request;
  timers.flush();
  assert.deepEqual(reveals, []);
});

test('invalidating a scheduled reveal clears its timer', async () => {
  const timers = fakeScheduler();
  const lifecycle = createDecisionRequestLifecycle(timers.scheduler);
  const reveals: string[] = [];
  await acquireAndReveal(lifecycle, Promise.resolve('scheduled'), reveals);
  assert.equal(timers.pending(), 1);
  lifecycle.invalidate();
  assert.equal(timers.pending(), 0);
  timers.flush();
  assert.deepEqual(reveals, []);
});
