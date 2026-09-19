import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildDiscoveryCacheKey } from '../src/features/discovery/cacheKey';
import { createDoDiscoveryContext } from '../src/features/discovery/context';
import {
  createMapViewportSearchContext,
  getIdleDiscoveryLocationLabel,
  resolveDiscoverySearchContext,
  selectMapViewportTimeZone,
  type DiscoverySearchContext,
} from '../src/features/discovery/destination';
import { validateDestinationApply } from '../src/features/discovery/destinationSelection';
import { normalizeGoogleTextSearchResponse } from '../src/features/discovery/googlePlaces';
import { mapDiscoveryFiltersToSessionFields } from '../src/features/discovery/intent';
import { createDefaultDiscoveryFilters } from '../src/features/discovery/options';
import { buildDiscoveryProviderRequests } from '../src/features/discovery/providerRequests';
import { buildCandidatePlannedExperience } from '../src/features/planned/plannedLifecycle';
import type { DiscoveryFilters, DiscoveryLocationSelection } from '../src/features/discovery/types';
import { materializeDiscoveryTime } from '../src/features/discovery/whatsOnNow';
import { resolveZonedDateTime } from '../src/features/discovery/zonedWhen';

const directory = dirname(fileURLToPath(import.meta.url));
const locations = {
  adelaide: { latitude: -34.9285, longitude: 138.6007, timeZone: 'Australia/Adelaide', label: 'Adelaide, SA' },
  melbourne: { latitude: -37.8136, longitude: 144.9631, timeZone: 'Australia/Melbourne', label: 'Melbourne, VIC' },
  london: { latitude: 51.5074, longitude: -0.1278, timeZone: 'Europe/London', label: 'London, UK' },
  newYork: { latitude: 40.7128, longitude: -74.006, timeZone: 'America/New_York', label: 'New York, NY, USA' },
  tokyo: { latitude: 35.6762, longitude: 139.6503, timeZone: 'Asia/Tokyo', label: 'Tokyo, Japan' },
} as const;

const destination = (
  key: keyof typeof locations,
): Extract<DiscoveryLocationSelection, { mode: 'destination' }> => ({
  mode: 'destination',
  ...locations[key],
  placeId: `google-${key}`,
});

const filtersAt = (location: DiscoveryLocationSelection): DiscoveryFilters => ({
  ...createDefaultDiscoveryFilters(new Date('2030-08-20T00:00:00.000Z')),
  location,
  timeMode: 'NOW',
});

const providerRequestsAt = (searchContext: DiscoverySearchContext, filters = filtersAt(destination('melbourne'))) =>
  buildDiscoveryProviderRequests({
    context: createDoDiscoveryContext(searchContext, '', filters)!,
    radiusMeters: 20_000,
    maxCandidates: 20,
    availabilityMinutes: 180,
    nowWindowMinutes: 180,
  });

test('current location resolution is generic across Adelaide, Melbourne, and London fixtures', async () => {
  for (const key of ['adelaide', 'melbourne', 'london'] as const) {
    const fixture = locations[key];
    const context = await resolveDiscoverySearchContext(
      { mode: 'current', label: 'Current location', timeZone: fixture.timeZone },
      {
        getCurrentLocation: async () => ({ ...fixture, label: 'Current location', source: 'device' }),
        resolveCurrentTimeZone: async () => fixture.timeZone,
      },
    );
    assert.deepEqual(
      [context?.mode, context?.latitude, context?.longitude, context?.timeZone, context?.source],
      ['current', fixture.latitude, fixture.longitude, fixture.timeZone, 'device'],
    );
  }
});

test('destination resolution never calls device location and supports global fixtures', async () => {
  let deviceCalls = 0;
  for (const key of ['melbourne', 'london', 'newYork', 'tokyo'] as const) {
    const selected = destination(key);
    const context = await resolveDiscoverySearchContext(selected, {
      getCurrentLocation: async () => {
        deviceCalls += 1;
        return { ...locations.adelaide, label: 'Current location', source: 'device' };
      },
      resolveCurrentTimeZone: async () => locations.adelaide.timeZone,
    });
    assert.deepEqual(
      [context?.mode, context?.latitude, context?.longitude, context?.timeZone, context?.placeId],
      ['destination', selected.latitude, selected.longitude, selected.timeZone, selected.placeId],
    );
  }
  assert.equal(deviceCalls, 0);
});

test('Melbourne golden path shares one center across Nearby, Places, events, distance, session, and label', async () => {
  const selected = destination('melbourne');
  const filters = filtersAt(selected);
  const context = (await resolveDiscoverySearchContext(selected, {
    getCurrentLocation: async () => { throw new Error('Destination must not request device location.'); },
    resolveCurrentTimeZone: async () => { throw new Error('Destination must not request device timezone.'); },
  }))!;
  const requests = providerRequestsAt(context, filters);
  for (const request of [requests.nearby, requests.places, requests.events]) {
    assert.deepEqual([request.latitude, request.longitude], [selected.latitude, selected.longitude]);
  }
  assert.equal(requests.events.destinationTimeZone, 'Australia/Melbourne');

  const normalized = normalizeGoogleTextSearchResponse({ places: [{
    id: 'melbourne-venue', displayName: { text: 'Melbourne Venue' },
    location: { latitude: -37.805, longitude: 144.9631 },
  }] }, requests.places).candidates[0]!;
  assert.ok((normalized.distanceKm ?? 999) < 2, 'distance must use the Melbourne search center');

  const session = mapDiscoveryFiltersToSessionFields(filters, 20, context);
  assert.deepEqual(
    [session.searchLatitude, session.searchLongitude, session.searchLocationLabel, session.searchTimezone],
    [selected.latitude, selected.longitude, selected.label, selected.timeZone],
  );
  assert.equal(getIdleDiscoveryLocationLabel(selected, true), 'Melbourne');

  const planned = buildCandidatePlannedExperience(
    normalized,
    '2030-08-20T09:00:00.000Z',
    undefined,
    context.timeZone,
  );
  assert.deepEqual(
    [planned.latitude, planned.longitude, planned.timeZone, planned.plannedFor],
    [normalized.latitude, normalized.longitude, 'Australia/Melbourne', '2030-08-20T09:00:00.000Z'],
  );
});

test('London NOW uses London context and the current instant without a device-timezone substitution', async () => {
  const now = new Date('2030-08-20T20:15:00.000Z');
  const selected = destination('london');
  const materialized = materializeDiscoveryTime(filtersAt(selected), now);
  const context = (await resolveDiscoverySearchContext(selected, {
    getCurrentLocation: async () => { throw new Error('not called'); },
    resolveCurrentTimeZone: async () => 'Australia/Adelaide',
  }))!;
  const requests = providerRequestsAt(context, materialized);
  assert.equal(materialized.requestedDateTime, now.toISOString());
  assert.equal(requests.events.destinationTimeZone, 'Europe/London');
  assert.deepEqual([requests.events.latitude, requests.events.longitude], [locations.london.latitude, locations.london.longitude]);
});

test('New York future 8 PM resolves from New York local time', () => {
  assert.equal(
    resolveZonedDateTime('2030-08-20', '20:00', locations.newYork.timeZone),
    '2030-08-21T00:00:00.000Z',
  );
});

test('cache identities cannot cross current, Melbourne, London, or destination place IDs', () => {
  const currentFilters = filtersAt({ mode: 'current', label: 'Current location', timeZone: locations.adelaide.timeZone });
  const melbourneFilters = filtersAt(destination('melbourne'));
  const londonFilters = filtersAt(destination('london'));
  const base = { authIdentity: 'user', query: '', radiusKm: 20 };
  const currentKey = buildDiscoveryCacheKey({ ...base, filters: currentFilters, location: { ...locations.adelaide, source: 'device' } });
  const melbourneContext = { mode: 'destination' as const, source: 'destination' as const, ...locations.melbourne, placeId: 'google-melbourne' };
  const melbourneKey = buildDiscoveryCacheKey({ ...base, filters: melbourneFilters, location: melbourneContext });
  const londonKey = buildDiscoveryCacheKey({ ...base, filters: londonFilters, location: { source: 'destination', ...locations.london } });
  assert.notEqual(currentKey, melbourneKey);
  assert.notEqual(melbourneKey, londonKey);
  assert.equal(
    melbourneKey,
    buildDiscoveryCacheKey({ ...base, filters: melbourneFilters, location: melbourneContext }),
    'replacements in one destination session should keep the same cache identity',
  );
  assert.notEqual(
    melbourneKey,
    buildDiscoveryCacheKey({
      ...base,
      filters: { ...melbourneFilters, location: { ...destination('melbourne'), placeId: 'different-place-id' } },
      location: melbourneContext,
    }),
  );
});

test('failed or unselected destinations block Apply instead of falling back to current location', async () => {
  assert.equal(validateDestinationApply({ destinationBusy: false, destinationQuery: 'Melbourne', destinationRequiresSelection: true }), 'Choose a destination from the suggestions.');
  assert.equal(validateDestinationApply({ destinationBusy: true, destinationQuery: 'Melbourne', destinationRequiresSelection: true }), 'Wait for the destination to finish resolving.');
  assert.equal(validateDestinationApply({ destinationBusy: false, destinationQuery: '', destinationRequiresSelection: false }), undefined);
  assert.equal(await resolveDiscoverySearchContext(
    { ...destination('london'), timeZone: 'Not/A_Timezone' },
    {
      getCurrentLocation: async () => { throw new Error('must not fall back'); },
      resolveCurrentTimeZone: async () => 'Australia/Adelaide',
    },
  ), undefined);
});

test('map viewport context is independent from device and destination state', () => {
  const context = createMapViewportSearchContext(
    locations.tokyo.latitude,
    locations.tokyo.longitude,
    locations.tokyo.timeZone,
  );
  assert.deepEqual(
    [context?.mode, context?.source, context?.latitude, context?.longitude, context?.timeZone],
    ['map_viewport', 'map_viewport', locations.tokyo.latitude, locations.tokyo.longitude, locations.tokyo.timeZone],
  );
  assert.equal(selectMapViewportTimeZone({
    serverTimeZone: locations.tokyo.timeZone,
    matchesPhysicalCenter: false,
    deviceTimeZone: locations.adelaide.timeZone,
  }), locations.tokyo.timeZone);
  assert.equal(selectMapViewportTimeZone({
    matchesPhysicalCenter: false,
    deviceTimeZone: locations.adelaide.timeZone,
  }), undefined, 'a panned viewport must not inherit the device timezone');
  assert.equal(selectMapViewportTimeZone({
    matchesPhysicalCenter: true,
    deviceTimeZone: locations.adelaide.timeZone,
  }), locations.adelaide.timeZone);
});

test('Do integrates resolved destination validation, next-location reset, and location-safe traces', async () => {
  const [doScreen, modal] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/DiscoveryFilterModal.tsx'), 'utf8'),
  ]);
  assert.doesNotMatch(doScreen, /latitude:\s*0[\s\S]*Unused current location/);
  assert.match(doScreen, /resolveDiscoverySearchContext\(activeFilters\.location/);
  assert.match(doScreen, /invalidateDiscoverySession\(nextFilters\.location\)/);
  assert.match(doScreen, /locationMode[\s\S]*searchLocationLabel[\s\S]*searchTimeZone[\s\S]*searchCenterSource/);
  assert.match(modal, /getDestinationApplyError/);
  assert.match(modal, /getLocationForDestinationApply\(destinationState, draft\.location\)/);
  assert.match(modal, /accessibilityLabel=\{`Selected location: \$\{draft\.location\.label\}`\}/);
  assert.match(modal, /getLocationForDestinationApply\(destinationState, draft\.location\)/);
  const destinationValidation = await readFile(resolve(directory, '../src/features/discovery/destinationSelection.ts'), 'utf8');
  assert.match(destinationValidation, /Choose a destination from the suggestions\./);
});
