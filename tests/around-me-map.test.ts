import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AROUND_ME_MARKER_ANCHOR,
  createAroundMeOpportunityDiagnostics,
  findReusableViewport,
  getAroundMeMarkerAnchor,
  getAroundMeMarkerZIndex,
  hasMeaningfulViewportChange,
  mapMarkerClass,
  mergeAroundMeCandidates,
  toNearbyViewportRequest,
  type MapViewport,
} from '../src/features/discovery/aroundMeViewport';
import { CANDIDATE_MAP_ICONS } from '../src/features/discovery/candidateMapPresentation';
import { SPONSAYS_AROUND_ME_MAP_STYLE } from '../src/features/discovery/aroundMeMapStyle';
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
  assert.match(screen, /createMapViewportDiscoveryContext[\s\S]*googleMapsIntelligenceProvider\.discoverStructured[\s\S]*ticketmasterEventIntelligenceProvider\.discover[\s\S]*Promise\.all\(\[placesPromise, eventsPromise\]\)/);
  assert.match(screen, /if \(!authIdentity\)[\s\S]*updateCandidates\(demoCandidates\)/);
  assert.equal(getAroundMeProviderMode('user-1'), 'live');
  assert.equal(getAroundMeProviderMode(null), 'demo');
});

test('settled map movement distinguishes tiny motion from a material refresh area', () => {
  assert.equal(hasMeaningfulViewportChange(viewport, { ...viewport, latitude: viewport.latitude + 0.0002 }), false);
  assert.equal(hasMeaningfulViewportChange(viewport, { ...viewport, latitude: viewport.latitude + 0.03 }), true);
  assert.equal(hasMeaningfulViewportChange(viewport, { ...viewport, latitudeDelta: 0.04, longitudeDelta: 0.04 }), true);
});

test('latest panned viewport owns provider results and fallback timezone stays at its labelled center', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /viewportRequestGeneration/);
  assert.match(screen, /requestGeneration !== viewportRequestGeneration\.current/);
  assert.match(screen, /source === 'adelaide_fallback' && matchesRequestedCenter/);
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
  assert.match(screen, /onPress=\{\(\) => selectMarker\(identity\)\}/);
  assert.match(screen, /<CandidateSourceSummary candidate=\{selected\} compact \/>/);
  assert.match(screen, />Get Directions</);
  assert.match(screen, />I’M IN</);
  assert.doesNotMatch(screen.match(/<Marker[\s\S]*?<\/Marker>/)?.[0] ?? '', /router\./);
});

test('selected marker keeps stable identity, image resource, and bottom-aligned native geometry', async () => {
  assert.deepEqual(AROUND_ME_MARKER_ANCHOR, { x: 0.5, y: 0.84375 });
  assert.deepEqual(getAroundMeMarkerAnchor(), AROUND_ME_MARKER_ANCHOR);
  assert.equal(getAroundMeMarkerZIndex(false), 1);
  assert.equal(getAroundMeMarkerZIndex(true), 3);

  const [screen, assets] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/aroundMeMarkerAssets.ts'), 'utf8'),
  ]);
  assert.match(screen, /anchor=\{AROUND_ME_MARKER_ANCHOR\}/);
  assert.match(screen, /key=\{identity\}/);
  assert.match(screen, /identifier=\{identity\}/);
  assert.match(screen, /image=\{getAroundMeMarkerImage\(markerPresentation\.icon\)\}/);
  assert.match(screen, /accessibilityState=\{\{ selected: selectedMarker \}\}/);
  assert.doesNotMatch(assets, /-selected\.png/);
});

test('iOS markers use native static images without React child snapshots or tracking hacks', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /<Marker[\s\S]*image=\{getAroundMeMarkerImage/);
  assert.doesNotMatch(screen, /tracksViewChanges|markerWrapper|getAroundMeMarkerSnapshotKey|selectedMarker:\s*\{/);
  assert.doesNotMatch(screen, /<Marker[^/]*>\s*<View/);
  assert.match(screen, /const selectMarker = \(nextIdentity\?: string\) => setSelectedIdentity\(nextIdentity\)/);
  assert.match(screen, /const selected = useMemo\(\(\) => candidates\.find[\s\S]*selectedIdentity/);
});

test('every marker icon has matching normal, selected, 2x, and 3x bundled assets', async () => {
  for (const icon of CANDIDATE_MAP_ICONS) {
    for (const selected of ['', '-selected']) {
      const normalPath = resolve(directory, `../assets/markers/${icon}${selected}.png`);
      const doublePath = resolve(directory, `../assets/markers/${icon}${selected}@2x.png`);
      const triplePath = resolve(directory, `../assets/markers/${icon}${selected}@3x.png`);
      assert.equal(existsSync(normalPath), true, normalPath);
      assert.equal(existsSync(doublePath), true, doublePath);
      assert.equal(existsSync(triplePath), true, triplePath);
      const [normal, double, triple] = await Promise.all([
        readFile(normalPath), readFile(doublePath), readFile(triplePath),
      ]);
      assert.deepEqual([normal.readUInt32BE(16), normal.readUInt32BE(20)], [64, 64]);
      assert.deepEqual([double.readUInt32BE(16), double.readUInt32BE(20)], [128, 128]);
      assert.deepEqual([triple.readUInt32BE(16), triple.readUInt32BE(20)], [192, 192]);
    }
  }
});

test('optional marker preload never gates initial native marker mounting and fallback is bundled', async () => {
  const [screen, assets, generator] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/aroundMeMarkerAssets.ts'), 'utf8'),
    readFile(resolve(directory, '../scripts/generate-marker-assets.mjs'), 'utf8'),
  ]);
  assert.match(assets, /Asset\.loadAsync\(AROUND_ME_MARKER_ASSET_MODULES\)/);
  assert.match(assets, /FALLBACK_NORMAL_MARKER/);
  assert.match(screen, /preloadAroundMeMarkerAssets\(\)/);
  assert.match(screen, /\{candidates\.map\(\(candidate\) =>/);
  assert.doesNotMatch(screen, /markerAssetsReady \? candidates\.map/);
  assert.match(screen, /markerAssetsReadyRef\.current = true/);
  assert.doesNotMatch(generator, /for \(let dy = 0; dy < scale/);
  assert.match(generator, /scaledRadius = radius \* scale/);
});

test('24-hour experiences survive Around Me while airports and utilities never become pins', () => {
  const allHours = [{ open: { day: 0, hour: 0, minute: 0 } }];
  const bakery = {
    ...place, id: 'bakery', providerId: 'bakery', name: 'Late Bakery',
    primaryType: 'bakery', types: ['bakery'], regularOpeningPeriods: allHours,
  };
  const airport = {
    ...place, id: 'airport', providerId: 'airport', name: 'Airport',
    primaryType: 'airport', types: ['airport'], regularOpeningPeriods: allHours,
  };
  const supermarket = {
    ...place, id: 'supermarket', providerId: 'supermarket', name: 'Supermarket',
    primaryType: 'supermarket', types: ['supermarket'], regularOpeningPeriods: allHours,
  };
  const now = new Date('2030-08-20T10:00:00.000Z');
  assert.deepEqual(mergeAroundMeCandidates([], [bakery, airport, supermarket], now), [bakery]);
  assert.deepEqual(createAroundMeOpportunityDiagnostics(
    [bakery, airport, supermarket], now, 'Australia/Adelaide', true,
  ), {
    rawCandidateCount: 3,
    aroundMeCandidateCount: 1,
    excludedNonExperiential: 2,
    excludedTransportInfrastructure: 1,
    twentyFourHourEligibleCount: 1,
    raw24HourCandidateCount: 3,
    eligible24HourCandidateCount: 1,
    markerAssetsReady: true,
    markerCandidateCount: 1,
    markerComponentCount: 1,
    initialMarkerRenderComplete: true,
  });
});

test('eligible candidates mount regardless of marker preload readiness', () => {
  const now = new Date('2030-08-20T10:00:00.000Z');
  const before = createAroundMeOpportunityDiagnostics([place], now, 'Australia/Adelaide', false);
  const after = createAroundMeOpportunityDiagnostics([place], now, 'Australia/Adelaide', true);
  assert.equal(before.rawCandidateCount, 1);
  assert.equal(before.markerCandidateCount, 1);
  assert.equal(before.markerComponentCount, 1);
  assert.equal(before.initialMarkerRenderComplete, true);
  assert.equal(after.markerCandidateCount, 1);
});

test('selection changes never alter the stable marker tree or underlying image resource', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  const marker = screen.match(/<Marker[\s\S]*?\/>/)?.[0] ?? '';
  assert.match(marker, /key=\{identity\}/);
  assert.match(marker, /identifier=\{identity\}/);
  assert.match(marker, /image=\{getAroundMeMarkerImage\(markerPresentation\.icon\)\}/);
  assert.doesNotMatch(marker, /image=\{[^}]*selectedMarker/);
  assert.match(marker, /zIndex=\{getAroundMeMarkerZIndex\(selectedMarker\)\}/);
  assert.match(screen, /const selected = useMemo\(\(\) => candidates\.find/);
  assert.doesNotMatch(screen, /filter\([^\n]*selectedIdentity|key=\{[^}]*selectedMarker/);
});

test('Around Me loads once automatically, then exposes explicit refresh for material map movement', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  const settledHandler = screen.match(/const onRegionSettled = \(next: Region\) => \{[\s\S]*?\n  \};/)?.[0] ?? '';
  assert.match(screen, /void loadViewport\(nextRegion, nextLocation, false, token\)/);
  assert.match(settledHandler, /hasMeaningfulViewportChange/);
  assert.match(settledHandler, /setMapSearchDirty\(true\)/);
  assert.doesNotMatch(settledHandler, /loadViewport/);
  assert.match(screen, /onPress=\{refreshCurrentViewport\}/);
  assert.match(screen, /void loadViewport\(settledViewport\.current, location, true\)/);
  assert.match(screen, /setRefreshFailed\(true\)/);
  assert.doesNotMatch(screen, /Some nearby discoveries could not be refreshed/);
});

test('Around Me map style hides Google POI clutter while preserving navigation context', async () => {
  const hidden = SPONSAYS_AROUND_ME_MAP_STYLE.filter((rule) =>
    rule.stylers.some((styler) => styler.visibility === 'off'));
  assert.ok(hidden.some((rule) => rule.featureType === 'poi' && rule.elementType === 'labels'));
  assert.ok(hidden.some((rule) => rule.featureType === 'poi.business'));
  assert.ok(hidden.some((rule) => rule.featureType === 'transit.station' && rule.elementType === 'labels.icon'));
  assert.ok(SPONSAYS_AROUND_ME_MAP_STYLE.some((rule) => rule.featureType === 'road' && rule.elementType === 'geometry'));
  assert.ok(SPONSAYS_AROUND_ME_MAP_STYLE.some((rule) => rule.featureType === 'administrative.locality'));
  assert.ok(SPONSAYS_AROUND_ME_MAP_STYLE.some((rule) => rule.featureType === 'water'));

  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /customMapStyle=\{SPONSAYS_AROUND_ME_MAP_STYLE\}/);
  assert.match(screen, /showsUserLocation=\{location\?\.source === 'device'\}/);
});

test('place planning requires the shared wheel while events retain verified time', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /<DateTimeWheelPicker/);
  assert.match(screen, /planningIsEvent[\s\S]*verified event time/);
  assert.match(screen, />PLAN THIS</);
  assert.doesNotMatch(screen, /In about an hour|Tomorrow · 10:00 am|getMapPlanTimeOptions/);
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
