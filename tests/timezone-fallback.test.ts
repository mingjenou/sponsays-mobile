import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  resolveCurrentLocationTimeZone,
  selectDiscoveryTimeZone,
} from '../src/features/discovery/timeZoneResolution';
import {
  isValidIanaTimeZone,
  resolveZonedDateTime,
} from '../src/features/discovery/zonedWhen';

const directory = dirname(fileURLToPath(import.meta.url));

test('server timezone wins for current location without consulting the device fallback', async () => {
  let deviceCalls = 0;
  const resolution = await resolveCurrentLocationTimeZone(-34.9285, 138.6007, {
    resolveServerTimeZone: async (latitude, longitude) => {
      assert.deepEqual([latitude, longitude], [-34.9285, 138.6007]);
      return 'Australia/Adelaide';
    },
    resolveDeviceTimeZone: () => {
      deviceCalls += 1;
      return 'Pacific/Auckland';
    },
  });
  assert.deepEqual(resolution, { timeZone: 'Australia/Adelaide', source: 'server' });
  assert.equal(deviceCalls, 0);
});

test('valid device timezone recovers a failed current-location server lookup and discovery continues', async () => {
  const resolution = await resolveCurrentLocationTimeZone(-34.9285, 138.6007, {
    resolveServerTimeZone: async () => undefined,
    resolveDeviceTimeZone: () => 'Australia/Adelaide',
  });
  assert.deepEqual(resolution, { timeZone: 'Australia/Adelaide', source: 'device' });

  const doScreen = await readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8');
  assert.match(doScreen, /resolveDiscoverySearchContext[\s\S]*resolveCurrentLocationTimeZone[\s\S]*if \(!location\)[\s\S]*return;[\s\S]*googleMapsIntelligenceProvider\.discoverStructured/);
});

test('missing or invalid server and device timezones produce provider-error copy, never no-match copy', async () => {
  assert.equal(isValidIanaTimeZone('Not/A_Time_Zone'), false);
  assert.equal(await resolveCurrentLocationTimeZone(-34.9285, 138.6007, {
    resolveServerTimeZone: async () => 'Not/A_Time_Zone',
    resolveDeviceTimeZone: () => undefined,
  }), undefined);

  const doScreen = await readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8');
  const failureStart = doScreen.indexOf('if (!location)');
  const failureEnd = doScreen.indexOf('setLocationLabel(', failureStart);
  const failureBranch = doScreen.slice(failureStart, failureEnd);
  assert.match(failureBranch, /We couldn't confirm your local time\. Try again\./);
  assert.match(failureBranch, /setStatus\('provider-error'\)/);
  assert.doesNotMatch(failureBranch, /Nothing fits all of that|setStatus\('empty'\)/);
});

test('destination timezone never falls back to the device timezone', () => {
  const invalidDestination = {
    mode: 'destination' as const,
    label: 'London, UK',
    latitude: 51.5074,
    longitude: -0.1278,
    placeId: 'london',
    timeZone: 'Invalid/London',
  };
  assert.equal(selectDiscoveryTimeZone(invalidDestination, undefined, 'Australia/Adelaide'), undefined);
  assert.deepEqual(selectDiscoveryTimeZone(
    { ...invalidDestination, timeZone: 'Europe/London' },
    undefined,
    'Australia/Adelaide',
  ), { timeZone: 'Europe/London', source: 'destination' });
});

test('Adelaide device fallback resolves the selected Adelaide local datetime correctly', () => {
  assert.equal(isValidIanaTimeZone('Australia/Adelaide'), true);
  assert.equal(
    resolveZonedDateTime('2026-08-23', '18:30', 'Australia/Adelaide'),
    '2026-08-23T09:00:00.000Z',
  );
});
