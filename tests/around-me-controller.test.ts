import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  aroundMeReducer,
  createAroundMeState,
} from '../src/features/discovery/aroundMeController';
import type { MapViewport } from '../src/features/discovery/aroundMeViewport';
import type { PlaceCandidate } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const initialViewport: MapViewport = {
  latitude: -34.9285,
  longitude: 138.6007,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};
const location = {
  latitude: initialViewport.latitude,
  longitude: initialViewport.longitude,
  source: 'device' as const,
  label: 'Current location',
};
const candidate = (index: number): PlaceCandidate => ({
  id: `place-${index}`,
  providerId: `place-${index}`,
  provider: 'google_places',
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: `Place ${index}`,
  primaryType: 'cafe',
  types: ['cafe'],
  tags: ['cafe'],
  latitude: initialViewport.latitude + index / 10_000,
  longitude: initialViewport.longitude + index / 10_000,
  distanceKm: index / 10,
  isOpen: true,
});

test('fresh Around Me initialization commits every candidate without a refresh', () => {
  const candidates = Array.from({ length: 10 }, (_, index) => candidate(index));
  let state = aroundMeReducer(createAroundMeState(initialViewport), {
    type: 'reset-live',
    viewport: initialViewport,
    timeZone: 'Australia/Adelaide',
  });
  state = aroundMeReducer(state, { type: 'location-resolved', viewport: initialViewport, location });
  state = aroundMeReducer(state, { type: 'load-started', phase: 'initial' });
  state = aroundMeReducer(state, {
    type: 'load-committed',
    viewport: initialViewport,
    candidates,
    timeZone: 'Australia/Adelaide',
  });
  assert.equal(state.loadStatus, 'ready');
  assert.equal(state.initializingMap, false);
  assert.equal(state.candidates.length, 10);
  assert.equal(state.searchAreaDirty, false);
});

test('initial map animation settlement cannot dirty or cancel the initial load', () => {
  const candidates = Array.from({ length: 10 }, (_, index) => candidate(index));
  let state = aroundMeReducer(createAroundMeState(initialViewport), {
    type: 'reset-live',
    viewport: initialViewport,
  });
  state = aroundMeReducer(state, { type: 'location-resolved', viewport: initialViewport, location });
  state = aroundMeReducer(state, {
    type: 'viewport-settled',
    viewport: { ...initialViewport, latitude: initialViewport.latitude + 0.001 },
    live: true,
  });
  assert.equal(state.initializingMap, true);
  assert.equal(state.searchAreaDirty, false);
  state = aroundMeReducer(state, {
    type: 'load-committed',
    viewport: initialViewport,
    candidates,
    timeZone: 'Australia/Adelaide',
  });
  assert.equal(state.candidates.length, 10);
});

test('selecting every native pin preserves the stable candidate array and identities', () => {
  const candidates = Array.from({ length: 10 }, (_, index) => candidate(index));
  let state = aroundMeReducer(createAroundMeState(initialViewport), {
    type: 'load-committed',
    viewport: initialViewport,
    candidates,
    timeZone: 'Australia/Adelaide',
  });
  const originalCandidates = state.candidates;
  const originalIds = state.candidates.map((item) => `${item.provider}:${item.providerId}`);
  originalIds.forEach((candidateId) => {
    state = aroundMeReducer(state, { type: 'select-candidate', candidateId });
    assert.equal(state.candidates, originalCandidates);
    assert.deepEqual(state.candidates.map((item) => `${item.provider}:${item.providerId}`), originalIds);
  });
  state = aroundMeReducer(state, { type: 'select-candidate' });
  assert.equal(state.candidates, originalCandidates);
});

test('selection camera settlement preserves an existing manual-refresh prompt', () => {
  const candidates = [candidate(1)];
  const moved = { ...initialViewport, longitude: initialViewport.longitude + 0.05 };
  let state = aroundMeReducer(createAroundMeState(initialViewport), {
    type: 'load-committed',
    viewport: initialViewport,
    candidates,
    timeZone: 'Australia/Adelaide',
  });
  state = aroundMeReducer(state, { type: 'viewport-settled', viewport: moved, live: true });
  assert.equal(state.searchAreaDirty, true);

  state = aroundMeReducer(state, {
    type: 'viewport-settled',
    viewport: { ...moved, latitude: candidates[0]!.latitude, longitude: candidates[0]!.longitude },
    live: false,
  });
  assert.equal(state.searchAreaDirty, true);
});

test('device location survives selection, pan, refresh, failure, and provider messages', () => {
  const candidates = Array.from({ length: 3 }, (_, index) => candidate(index));
  const refreshed = Array.from({ length: 3 }, (_, index) => candidate(index + 10));
  const [firstCandidate] = candidates;
  assert.ok(firstCandidate);
  const moved = { ...initialViewport, longitude: initialViewport.longitude + 0.05 };
  let state = aroundMeReducer(createAroundMeState(initialViewport), {
    type: 'location-resolved',
    viewport: initialViewport,
    location,
  });
  state = aroundMeReducer(state, {
    type: 'load-committed',
    viewport: initialViewport,
    candidates,
    timeZone: 'Australia/Adelaide',
  });

  state = aroundMeReducer(state, {
    type: 'select-candidate',
    candidateId: `${firstCandidate.provider}:${firstCandidate.providerId}`,
  });
  assert.equal(state.location, location);

  state = aroundMeReducer(state, { type: 'viewport-settled', viewport: moved, live: true });
  assert.equal(state.location, location);

  state = aroundMeReducer(state, { type: 'load-started', phase: 'refresh' });
  assert.equal(state.location, location);

  state = aroundMeReducer(state, {
    type: 'load-committed',
    viewport: moved,
    candidates: refreshed,
    timeZone: 'Australia/Adelaide',
    message: 'Provider refresh completed.',
  });
  assert.equal(state.location, location);

  state = aroundMeReducer(state, { type: 'load-started', phase: 'refresh' });
  state = aroundMeReducer(state, { type: 'load-failed', message: 'Provider refresh failed.' });
  assert.equal(state.location, location);

  state = aroundMeReducer(state, { type: 'set-message', message: 'Provider notice.' });
  assert.equal(state.location, location);

  state = aroundMeReducer(state, { type: 'dismiss-message' });
  assert.equal(state.location, location);
});

test('explicit refresh replaces the viewport universe and failure keeps existing pins', () => {
  const first = Array.from({ length: 10 }, (_, index) => candidate(index));
  const refreshed = Array.from({ length: 8 }, (_, index) => candidate(index + 20));
  let state = aroundMeReducer(createAroundMeState(initialViewport), {
    type: 'load-committed',
    viewport: initialViewport,
    candidates: first,
    timeZone: 'Australia/Adelaide',
  });
  const moved = { ...initialViewport, longitude: initialViewport.longitude + 0.05 };
  state = aroundMeReducer(state, { type: 'viewport-settled', viewport: moved, live: true });
  assert.equal(state.searchAreaDirty, true);
  state = aroundMeReducer(state, { type: 'load-started', phase: 'refresh' });
  state = aroundMeReducer(state, {
    type: 'load-committed',
    viewport: moved,
    candidates: refreshed,
    timeZone: 'Australia/Adelaide',
  });
  assert.deepEqual(state.candidates.map(({ id }) => id), refreshed.map(({ id }) => id));

  state = aroundMeReducer(state, { type: 'load-started', phase: 'refresh' });
  const retained = state.candidates;
  state = aroundMeReducer(state, { type: 'load-failed' });
  assert.equal(state.candidates, retained);
  assert.equal(state.loadStatus, 'retry');
});

test('a healthy empty live result explains the empty map', () => {
  const state = aroundMeReducer(createAroundMeState(initialViewport), {
    type: 'load-committed',
    viewport: initialViewport,
    candidates: [],
    message: 'No open places or current events were found in this map area. Move the map and refresh.',
  });

  assert.equal(state.loadStatus, 'ready');
  assert.match(state.message ?? '', /No open places or current events/);
});

test('Around Me screen uses one reducer state and native pinColor markers only', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /useReducer\([\s\S]*aroundMeReducer/);
  assert.match(screen, /mapState\.candidates\.map/);
  assert.match(screen, /pinColor=\{mapState\.selectedCandidateId === identity \? colors\.coral : colors\.blue\}/);
  assert.match(screen, /key=\{identity\}[\s\S]*coordinate=\{\{ latitude: candidate\.latitude, longitude: candidate\.longitude \}\}/);
  assert.doesNotMatch(screen, /identifier=|zIndex=|accessibilityState=/);
  assert.doesNotMatch(screen, /image=|tracksViewChanges|preloadAroundMeMarkerAssets|markerAssetsReady/);
  assert.doesNotMatch(screen, /viewportRequestGeneration/);
});
