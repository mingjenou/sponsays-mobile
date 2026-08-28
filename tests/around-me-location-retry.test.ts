import assert from 'node:assert/strict';
import test from 'node:test';
import { createAroundMeLocationRetryController } from '../src/features/discovery/aroundMeLocationRetry';
import type { DiscoveryLocation, DiscoveryLocationResult } from '../src/features/discovery/locationService';

const location = {
  latitude: -34.9285,
  longitude: 138.6007,
  source: 'device' as const,
  label: 'Current location',
};

const callbacks = (audit: { failures: string[]; locations: number; discoveries: number }) => ({
  isCurrent: () => true,
  onStarted: () => undefined,
  onFailure: (status: 'permission-denied' | 'unavailable') => { audit.failures.push(status); },
  onSuccess: async () => {
    audit.locations += 1;
    audit.discoveries += 1;
  },
});

test('Retry requests physical location again when no prior location exists', async () => {
  let attempts = 0;
  const controller = createAroundMeLocationRetryController(async () => {
    attempts += 1;
    return { status: 'success', location };
  });
  const audit = { failures: [] as string[], locations: 0, discoveries: 0 };
  assert.equal(await controller.retry(callbacks(audit)), 'success');
  assert.equal(attempts, 1);
  assert.deepEqual(audit, { failures: [], locations: 1, discoveries: 1 });
});

test('permission denial and acquisition failure both remain recoverable', async () => {
  const outcomes: DiscoveryLocationResult[] = [
    { status: 'permission-denied' },
    { status: 'unavailable' },
    { status: 'success', location },
  ];
  const controller = createAroundMeLocationRetryController(async () => outcomes.shift()!);
  const audit = { failures: [] as string[], locations: 0, discoveries: 0 };
  assert.equal(await controller.retry(callbacks(audit)), 'permission-denied');
  assert.equal(await controller.retry(callbacks(audit)), 'unavailable');
  assert.equal(await controller.retry(callbacks(audit)), 'success');
  assert.deepEqual(audit.failures, ['permission-denied', 'unavailable']);
  assert.equal(audit.locations, 1);
  assert.equal(audit.discoveries, 1);
});

test('duplicate Retry taps do not launch overlapping location attempts', async () => {
  let finish!: (result: DiscoveryLocationResult) => void;
  let attempts = 0;
  const controller = createAroundMeLocationRetryController(() => {
    attempts += 1;
    return new Promise<DiscoveryLocationResult>((resolve) => { finish = resolve; });
  });
  const audit = { failures: [] as string[], locations: 0, discoveries: 0 };
  const first = controller.retry(callbacks(audit));
  const second = controller.retry(callbacks(audit));
  assert.equal(await second, 'busy');
  assert.equal(attempts, 1);
  finish({ status: 'success', location });
  assert.equal(await first, 'success');
  assert.equal(audit.discoveries, 1);
});

test('success updates authoritative user location before discovery resumes', async () => {
  let userLocation: DiscoveryLocation | undefined;
  let discoveredFrom: DiscoveryLocation | undefined;
  const controller = createAroundMeLocationRetryController(async () => ({ status: 'success', location }));
  const result = await controller.retry({
    isCurrent: () => true,
    onStarted: () => undefined,
    onFailure: () => assert.fail('success must not fail'),
    onSuccess: async (nextLocation) => {
      userLocation = nextLocation;
      discoveredFrom = userLocation;
    },
  });
  assert.equal(result, 'success');
  assert.equal(userLocation?.source, 'device');
  assert.equal(discoveredFrom, userLocation);
});
