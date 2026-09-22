import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  mapDestinationServerError,
  parseDestinationSuggestions,
  parseResolvedDestination,
  type ResolvedDestination,
} from '../src/features/discovery/destinationContract';
import {
  createDestinationUiState,
  destinationResolutionMessage,
  destinationUiReducer,
  getDestinationApplyError,
  getLocationForDestinationApply,
  isDestinationApplyBlocked,
} from '../src/features/discovery/destinationSelection';
import type { DestinationSuggestion } from '../src/features/discovery/types';
import { createResolvedDestinationResponse } from '../supabase/functions/lookup-destination/contract';

const directory = dirname(fileURLToPath(import.meta.url));
const current = { mode: 'current', label: 'Current location', timeZone: 'Australia/Adelaide' } as const;
const melbourne: ResolvedDestination = {
  mode: 'destination',
  label: 'Melbourne VIC, Australia',
  placeId: 'google-melbourne',
  latitude: -37.8136,
  longitude: 144.9631,
  timeZone: 'Australia/Melbourne',
};
const london: ResolvedDestination = {
  mode: 'destination', label: 'London, UK', placeId: 'google-london',
  latitude: 51.5074, longitude: -0.1278, timeZone: 'Europe/London',
};
const newYork: ResolvedDestination = {
  mode: 'destination', label: 'New York, NY, USA', placeId: 'google-new-york',
  latitude: 40.7128, longitude: -74.006, timeZone: 'America/New_York',
};
const melbourneSuggestion: DestinationSuggestion = {
  placeId: melbourne.placeId,
  label: melbourne.label,
  mainText: 'Melbourne',
  secondaryText: 'VIC, Australia',
};

test('destination contract accepts Melbourne, London, and New York server fixtures', () => {
  for (const destination of [melbourne, london, newYork]) {
    assert.deepEqual(parseResolvedDestination({ destination }), { ok: true, value: destination });
  }
  assert.deepEqual(parseDestinationSuggestions({ suggestions: [melbourneSuggestion] }, 5), {
    ok: true,
    value: [melbourneSuggestion],
  });
});

test('server destination errors retain their actionable client stage', () => {
  assert.equal(mapDestinationServerError('UNAUTHORIZED', 'RESOLVE_FAILED'), 'UNAUTHENTICATED');
  assert.equal(mapDestinationServerError('PLACE_DETAILS_FAILED', 'RESOLVE_FAILED'), 'PLACE_DETAILS_FAILED');
  assert.equal(mapDestinationServerError('TIMEZONE_UNAVAILABLE', 'RESOLVE_FAILED'), 'TIMEZONE_UNAVAILABLE');
  assert.equal(mapDestinationServerError('TIMEZONE_PROVIDER_ERROR', 'RESOLVE_FAILED'), 'TIMEZONE_PROVIDER_ERROR');
  assert.equal(mapDestinationServerError('NETWORK_TIMEOUT', 'RESOLVE_FAILED'), 'NETWORK_TIMEOUT');
  assert.equal(mapDestinationServerError('PROVIDER_NOT_CONFIGURED', 'SUGGEST_FAILED'), 'PROVIDER_NOT_CONFIGURED');
  assert.equal(parseResolvedDestination({ destination: { ...melbourne, timeZone: 'Invalid/Zone' } }).ok, false);
});

test('Melbourne search, press, resolution, selected card authority, and Apply are one state path', () => {
  let state = createDestinationUiState(current);
  state = destinationUiReducer(state, { type: 'INPUT_CHANGED', value: 'Melbourne' });
  state = destinationUiReducer(state, { type: 'SEARCH_STARTED' });
  state = destinationUiReducer(state, { type: 'SEARCH_SUCCEEDED', suggestions: [melbourneSuggestion] });
  assert.equal(state.status, 'SUGGESTIONS');

  state = destinationUiReducer(state, { type: 'RESOLVE_STARTED', suggestion: melbourneSuggestion });
  assert.deepEqual([state.status, state.message], ['RESOLVING', 'Resolving Melbourne...']);
  state = destinationUiReducer(state, { type: 'RESOLVE_SUCCEEDED', destination: melbourne });

  assert.deepEqual(
    [state.status, state.inputText, state.resolvedDestination?.label, state.resolvedDestination?.timeZone],
    ['SELECTED', '', 'Melbourne VIC, Australia', 'Australia/Melbourne'],
  );
  assert.equal(isDestinationApplyBlocked(state, melbourne), false);
  assert.equal(getDestinationApplyError(state, melbourne), undefined);
  assert.deepEqual(getLocationForDestinationApply(state, current), melbourne);
});

test('timezone failure is explicit and cannot switch or apply an unresolved replacement', () => {
  let state = createDestinationUiState(melbourne);
  state = destinationUiReducer(state, { type: 'INPUT_CHANGED', value: 'London' });
  state = destinationUiReducer(state, {
    type: 'FAILED',
    code: 'TIMEZONE_UNAVAILABLE',
    message: destinationResolutionMessage(
      'TIMEZONE_UNAVAILABLE',
      london.label,
      'fallback',
    ),
  });
  assert.equal(state.message, "We found London, but couldn't confirm its local time.");
  assert.equal(state.resolvedDestination, melbourne);
  assert.equal(isDestinationApplyBlocked(state, melbourne), true);
});

test('cancel edit retains Melbourne and only explicit Current location clears it', () => {
  let state = createDestinationUiState(melbourne);
  state = destinationUiReducer(state, { type: 'INPUT_CHANGED', value: 'London' });
  state = destinationUiReducer(state, { type: 'CANCEL_CHANGE' });
  assert.deepEqual([state.status, state.inputText, state.resolvedDestination], ['SELECTED', '', melbourne]);

  state = destinationUiReducer(state, { type: 'CURRENT_SELECTED' });
  assert.deepEqual([state.status, state.resolvedDestination], ['IDLE', undefined]);
  assert.deepEqual(getLocationForDestinationApply(state, current), current);
});

test('UI shows the selected destination in Explore and applies it without another lookup', async () => {
  const [modal, doScreen] = await Promise.all([
    readFile(resolve(directory, '../src/features/discovery/DiscoveryFilterModal.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
  ]);
  assert.match(modal, /accessibilityLabel=\{`Selected location: \$\{draft\.location\.label\}`\}/);
  assert.match(modal, /draft\.location\.mode === 'destination' \? 'Change city' : 'Choose another city'/);
  assert.match(modal, /getLocationForDestinationApply\(destinationState, draft\.location\)/);
  assert.match(modal, /onApply\(commitDiscoveryFilterDraft\(\{/);
  assert.match(modal, /location: appliedLocation/);
  assert.doesNotMatch(modal.match(/const applyDraft = \(\) => \{[\s\S]*?\n  \};/)?.[0] ?? '', /resolveDestination/);
  assert.match(doScreen, /getIdleDiscoveryLocationLabel\(filters\.location, Boolean\(authIdentity\)\)/);
  assert.match(doScreen, /filters\.location\.mode === 'destination'[\s\S]*\? `Planning in \$\{locationLabel\}`[\s\S]*: 'Location is requested only when you SponSay'/);
  assert.match(doScreen, /<Text style=\{styles\.discoveryDetail\}>/);
});

test('lookup-destination preserves server stages and the exact success contract', async () => {
  const edge = await readFile(resolve(directory, '../supabase/functions/lookup-destination/index.ts'), 'utf8');
  assert.match(edge, /code: 'SUGGEST_FAILED'/);
  assert.match(edge, /code: 'PLACE_DETAILS_FAILED'/);
  assert.match(edge, /code: 'TIMEZONE_PROVIDER_ERROR'/);
  assert.match(edge, /code: 'TIMEZONE_UNAVAILABLE'/);
  assert.match(edge, /providerStatus=/);
  assert.deepEqual(createResolvedDestinationResponse(melbourne), { destination: melbourne });
  assert.match(edge, /createResolvedDestinationResponse/);
  assert.doesNotMatch(edge, /console\.(?:log|info|warn|error)\([^\n]*(?:apiKey|authorization)/i);
});
