import assert from 'node:assert/strict';
import test from 'node:test';
import { createAroundMeLocationRetryController } from '../src/features/discovery/aroundMeLocationRetry';
import type { DiscoveryLocationResult } from '../src/features/discovery/locationService';

const location = { latitude: -34.9285, longitude: 138.6007, source: 'device' as const, label: 'Current location' };
const callbacks = (audit: { failures: string[]; discoveries: number }) => ({
  isCurrent: () => true,
  onStarted: () => undefined,
  onFailure: (status: 'permission-denied' | 'unavailable') => { audit.failures.push(status); },
  onSuccess: async () => { audit.discoveries += 1; },
});

test('Around Me retry reacquires location and recovers after denial or failure', async () => {
  const outcomes: DiscoveryLocationResult[] = [
    { status: 'permission-denied' },
    { status: 'unavailable' },
    { status: 'success', location },
  ];
  const controller = createAroundMeLocationRetryController(async () => outcomes.shift()!);
  const audit = { failures: [] as string[], discoveries: 0 };
  assert.equal(await controller.retry(callbacks(audit)), 'permission-denied');
  assert.equal(await controller.retry(callbacks(audit)), 'unavailable');
  assert.equal(await controller.retry(callbacks(audit)), 'success');
  assert.deepEqual(audit, { failures: ['permission-denied', 'unavailable'], discoveries: 1 });
});

test('duplicate retry taps never overlap location attempts', async () => {
  let finish!: (result: DiscoveryLocationResult) => void;
  let attempts = 0;
  const controller = createAroundMeLocationRetryController(() => {
    attempts += 1;
    return new Promise<DiscoveryLocationResult>((resolve) => { finish = resolve; });
  });
  const audit = { failures: [] as string[], discoveries: 0 };
  const first = controller.retry(callbacks(audit));
  assert.equal(await controller.retry(callbacks(audit)), 'busy');
  finish({ status: 'success', location });
  assert.equal(await first, 'success');
  assert.equal(attempts, 1);
  assert.equal(audit.discoveries, 1);
});
