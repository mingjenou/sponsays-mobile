import assert from 'node:assert/strict';
import test from 'node:test';
import { findNativeCity } from '../src/features/discovery/nativeCity';
import { parseDestinationSuggestions } from '../src/features/discovery/destinationContract';
import { resolveDiscoverySearchContext } from '../src/features/discovery/destination';
import { createDoDiscoveryContext } from '../src/features/discovery/context';
import { createDefaultDiscoveryFilters } from '../src/features/discovery/options';

const point = { latitude: -33.8688, longitude: 151.2093 };
const address = {
  city: 'Sydney', country: 'Australia', region: 'NSW', isoCountryCode: 'AU', timezone: 'Australia/Sydney',
};
const geocoder = {
  geocodeAsync: async () => [point],
  reverseGeocodeAsync: async () => [address],
};

test('native city selection uses the reviewed destination and its own timezone throughout discovery', async () => {
  const suggestion = await findNativeCity('Sydney', geocoder, () => true);
  assert.equal(suggestion?.label, 'Sydney, NSW, Australia');
  const location = suggestion?.nativeCity;
  assert.ok(location);
  const source = await resolveDiscoverySearchContext(location, {
    getCurrentLocation: async () => assert.fail('device location requested'),
    resolveCurrentTimeZone: async () => assert.fail('device timezone requested'),
  });
  assert.ok(source);
  const context = createDoDiscoveryContext(source, '', { ...createDefaultDiscoveryFilters(), location });
  assert.deepEqual(context?.searchCenter, { ...point, source: 'destination' });
  assert.equal(context?.timeZone, 'Australia/Sydney');
  assert.equal(context?.coarseLocality?.countryCode, 'AU');
  assert.equal(context?.locationMode, 'DESTINATION');
});

test('native city lookup rejects missing or invalid evidence and stale queries', async () => {
  for (const bad of [{ timezone: null }, { timezone: 'Invalid/Zone' }, { city: '' }, { country: null }]) {
    assert.equal(await findNativeCity('Sydney', {
      ...geocoder, reverseGeocodeAsync: async () => [{ ...address, ...bad }],
    }, () => true), undefined);
  }
  let current = true;
  assert.equal(await findNativeCity('Sydney', {
    geocodeAsync: async () => { current = false; return [point]; },
    reverseGeocodeAsync: async () => assert.fail('stale city lookup'),
  }, () => current), undefined);
  assert.equal(await findNativeCity('Sydney', {
    geocodeAsync: async () => [{ ...point, latitude: 91 }],
    reverseGeocodeAsync: async () => assert.fail('invalid location'),
  }, () => true), undefined);
});

test('remote suggestions cannot inject a resolved native city', async () => {
  const city = await findNativeCity('Sydney', geocoder, () => true);
  const suggestions = parseDestinationSuggestions({ suggestions: [city] }, 5);
  assert.ok(suggestions.ok);
  assert.equal(suggestions.value.length, 1);
  assert.equal(suggestions.value[0]?.nativeCity, undefined);
});
