import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AROUND_ME_DEBOUNCE_MS,
  AROUND_ME_MARKER_SIZE,
  AROUND_ME_MARKER_WRAPPER_SIZE,
  AROUND_ME_SELECTED_MARKER_SIZE,
  findReusableViewport,
  getAroundMeMarkerAnchor,
  getMapPlanTimeOptions,
  hasMeaningfulViewportChange,
  mapMarkerClass,
  mergeAroundMeCandidates,
  toNearbyViewportRequest,
  type MapViewport,
} from '../src/features/discovery/aroundMeViewport';
import { dedupeDiscoveryCandidates } from '../src/features/discovery/deduplication';
import { getAroundMeProviderMode } from '../src/features/discovery/nearbyPlaces';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const viewport: MapViewport = { latitude: -34.9285, longitude: 138.6007, latitudeDelta: 0.08, longitudeDelta: 0.08 };
const place: PlaceCandidate = {
  id: 'venue-1', provider: 'google_places', providerId: 'venue-1', source: 'google_places_nearby_search',
  kind: 'PLACE', name: 'The Venue', category: 'Restaurant', latitude: -34.92, longitude: 138.61,
  tags: ['food'], sourceName: 'Google Maps', sourceType: 'place', isOpen: true,
};
const activity: PlaceCandidate = {
  ...place, id: 'activity-1', providerId: 'activity-1', kind: 'ACTIVITY', name: 'City Gallery', category: 'Art Gallery',
};
const event: EventCandidate = {
  id: 'event-1', provider: 'ticketmaster', providerId: 'event-1', source: 'ticketmaster_discovery',
  kind: 'EVENT', name: 'Concert at The Venue', category: 'Music', latitude: place.latitude, longitude: place.longitude,
  tags: ['event'], startsAt: '2030-08-31T10:00:00.000Z', opportunityScarcity: 0.8,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
};

test('Around Me is map-first with no search, category controls, or Search this area action', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /<ScreenContainer scroll=\{false\}/);
  assert.match(screen, /<MapView/);
  assert.doesNotMatch(screen, /TextInput|Search nearby|Search this area|const categories|applyCategory/);
});

test('authenticated map load combines places and events while demo mode stays local', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /Promise\.all\(\[[\s\S]*discoverNearbyPlaces[\s\S]*discoverRealEvents/);
  assert.match(screen, /if \(!authIdentity\)[\s\S]*updateCandidates\(demoCandidates\)/);
  assert.equal(getAroundMeProviderMode('user-1'), 'live');
  assert.equal(getAroundMeProviderMode(null), 'demo');
});

test('settled map refresh is debounced and tiny movements do not refetch', () => {
  assert.equal(AROUND_ME_DEBOUNCE_MS, 800);
  assert.equal(hasMeaningfulViewportChange(viewport, { ...viewport, latitude: viewport.latitude + 0.0002 }), false);
  assert.equal(hasMeaningfulViewportChange(viewport, { ...viewport, latitude: viewport.latitude + 0.03 }), true);
  assert.equal(hasMeaningfulViewportChange(viewport, { ...viewport, latitudeDelta: 0.04, longitudeDelta: 0.04 }), true);
});

test('viewport request is bounded and a recent nearby cache entry is reusable', () => {
  const request = toNearbyViewportRequest(viewport);
  assert.equal(request.radiusMeters! >= 500 && request.radiusMeters! <= 20_000, true);
  const entry = { viewport, candidates: [place], loadedAt: 1_000 };
  assert.equal(findReusableViewport([entry], { ...viewport, longitude: viewport.longitude + 0.0001 }, 2_000), entry);
  assert.equal(findReusableViewport([entry], { ...viewport, longitude: viewport.longitude + 0.05 }, 2_000), undefined);
});

test('cached pins survive empty or failed refreshes and expired events are excluded', () => {
  const expired = { ...event, providerId: 'expired', id: 'expired', startsAt: '2026-08-20T10:00:00.000Z' };
  assert.deepEqual(mergeAroundMeCandidates([place], [], new Date('2026-08-23T00:00:00.000Z')), [place]);
  assert.deepEqual(mergeAroundMeCandidates([place, expired], [], new Date('2026-08-23T00:00:00.000Z')), [place]);
});

test('provider IDs deduplicate while an event and its venue can coexist', () => {
  assert.equal(dedupeDiscoveryCandidates([place, { ...place }]).length, 1);
  const combined = dedupeDiscoveryCandidates([place, event]);
  assert.equal(combined.length, 2);
  assert.deepEqual(combined.map(mapMarkerClass), ['place', 'event']);
  assert.equal(mapMarkerClass(activity), 'activity');
});

test('marker selection opens a sourced preview without immediate navigation', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /onPress=\{\(\) => setSelectedIdentity\(identityFor\(candidate\)\)\}/);
  assert.match(screen, /<CandidateSourceSummary candidate=\{selected\} compact \/>/);
  assert.match(screen, />Get Directions</);
  assert.match(screen, />I’M IN</);
  assert.doesNotMatch(screen.match(/<Marker[\s\S]*?<\/Marker>/)?.[0] ?? '', /router\./);
});

test('selected marker has a centered unclipped wrapper without transform overflow', async () => {
  assert.ok(AROUND_ME_MARKER_WRAPPER_SIZE > AROUND_ME_SELECTED_MARKER_SIZE);
  assert.ok(AROUND_ME_SELECTED_MARKER_SIZE > AROUND_ME_MARKER_SIZE);
  assert.deepEqual(getAroundMeMarkerAnchor(false), { x: 0.5, y: 0.75 });
  assert.deepEqual(getAroundMeMarkerAnchor(true), { x: 0.5, y: 0.8125 });

  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  const wrapperStyle = screen.match(/markerWrapper: \{[^}]+\}/)?.[0] ?? '';
  const selectedStyle = screen.match(/selectedMarker: \{[^}]+\}/)?.[0] ?? '';
  assert.match(screen, /anchor=\{getAroundMeMarkerAnchor\(selectedMarker\)\}/);
  assert.match(screen, /collapsable=\{false\} style=\{styles\.markerWrapper\}/);
  assert.match(wrapperStyle, /alignItems: 'center'/);
  assert.match(wrapperStyle, /justifyContent: 'center'/);
  assert.match(wrapperStyle, /overflow: 'visible'/);
  assert.match(selectedStyle, /AROUND_ME_SELECTED_MARKER_SIZE/);
  assert.doesNotMatch(selectedStyle, /transform|overflow: 'hidden'/);
});

test('place planning requires an explicit time choice while events retain verified time', async () => {
  const options = getMapPlanTimeOptions(new Date('2026-08-23T12:00:00.000Z'));
  assert.equal(options.length, 3);
  assert.equal(options.every((option) => Date.parse(option.value) > Date.parse('2026-08-23T12:00:00.000Z')), true);
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /isEventCandidate\(selected\)[\s\S]*savePlan\(selected, selected\.startsAt\)/);
  assert.match(screen, /Nothing is scheduled until you choose/);
});

test('provider credentials remain server-only and both affected functions require authentication', async () => {
  const [screen, service, nearbyFunction, eventFunction] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/aroundMeService.ts'), 'utf8'),
    readFile(resolve(directory, '../supabase/functions/discover-nearby/index.ts'), 'utf8'),
    readFile(resolve(directory, '../supabase/functions/discover-events/index.ts'), 'utf8'),
  ]);
  assert.doesNotMatch(`${screen}\n${service}`, /GOOGLE_PLACES_API_KEY|TICKETMASTER_API_KEY/);
  assert.match(nearbyFunction, /Deno\.env\.get\('GOOGLE_PLACES_API_KEY'\)/);
  assert.match(eventFunction, /Deno\.env\.get\('TICKETMASTER_API_KEY'\)/);
  assert.match(nearbyFunction, /authClient\.auth\.getUser\(\)/);
  assert.match(eventFunction, /authClient\.auth\.getUser\(\)/);
});
