import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createCurrentLocationViewport,
  createAroundMeOpportunityDiagnostics,
  CURRENT_LOCATION_VIEW_RADIUS_KM,
  hasMeaningfulViewportChange,
  mapMarkerClass,
  mergeAroundMeCandidates,
  toNearbyViewportRequest,
  type MapViewport,
} from '../src/features/discovery/aroundMeViewport';
import { SPONSAYS_AROUND_ME_MAP_STYLE } from '../src/features/discovery/aroundMeMapStyle';
import { dedupeDiscoveryCandidates } from '../src/features/discovery/deduplication';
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

test('Around Me owns the live map without duplicating Explore search controls', async () => {
  const [screen, explore] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
  ]);
  assert.match(screen, /<ScreenContainer scroll=\{false\}/);
  assert.match(screen, /<MapView/);
  assert.match(screen, /<Text style=\{styles\.title\}>Around Me<\/Text>/);
  assert.doesNotMatch(screen, /<TextInput|<DiscoveryFilterModal|label="SponSays"|Search this area/);
  assert.match(explore, /<TextInput/);
  assert.match(explore, /<DiscoveryFilterModal/);
  assert.match(explore, /label="SponSays"/);
});

test('material map movement offers a centered explicit area refresh below search', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /mapState\.searchAreaDirty \|\| refreshFailed/);
  assert.match(screen, /Refresh this area/);
  assert.match(screen, /style=\{\[styles\.searchAreaButton/);
  assert.match(screen, /searchAreaButton: \{ position: 'absolute', top: spacing\.xl, alignSelf: 'center'/);
  assert.doesNotMatch(screen, /styles\.refreshButton/);
});

test('Around Me uses the platform-native map provider and fills the map stage', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.doesNotMatch(screen, /provider=\{PROVIDER_GOOGLE\}/);
  assert.doesNotMatch(screen, /import MapView, \{[^}]*PROVIDER_GOOGLE/);
  assert.match(screen, /customMapStyle=\{Platform\.OS === 'android' \? SPONSAYS_AROUND_ME_MAP_STYLE : undefined\}/);
  assert.match(screen, /mapType=\{Platform\.OS === 'ios' \? 'mutedStandard' : 'standard'\}/);
  assert.match(screen, /showsBuildings=\{false\}/);
  assert.match(screen, /showsIndoors=\{false\}/);
  assert.match(screen, /showsPointsOfInterests=\{false\}/);
  assert.match(screen, /showsTraffic=\{false\}/);
  assert.match(screen, /map: \{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 \}/);
});

test('Explore waits for device location and mounts the native map at that resolved viewport', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /\{mapState\.location \? \(\s*<MapView/);
  assert.match(screen, /initialRegion=\{mapState\.viewport\}/);
  assert.match(screen, /accessibilityLabel="Waiting for current location"/);
  assert.doesNotMatch(screen, /initialRegion=\{initialRegion\}/);
  const locationSuccess = screen.match(/onSuccess: async \(nextLocation\) => \{[\s\S]*?\n      \},/)?.[0] ?? '';
  assert.match(locationSuccess, /type: 'location-resolved'/);
  assert.match(locationSuccess, /const nextRegion = createCurrentLocationViewport\([\s\S]*nextLocation\.latitude,[\s\S]*nextLocation\.longitude/);
  assert.doesNotMatch(locationSuccess, /latitudeDelta: 0\.08|longitudeDelta: 0\.08/);
  assert.match(locationSuccess, /if \(mode === 'focused-refresh'\) map\.current\?\.animateToRegion/);
  assert.match(locationSuccess, /mode === 'initial' \? 'initial' : 'refresh'/);
});

test('Around Me loads authenticated places and events with no runtime demo branch', async () => {
  const [screen, acquisition] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/aroundMeAcquisition.ts'), 'utf8'),
  ]);
  assert.match(screen, /acquireAroundMeViewport\(\{/);
  assert.match(acquisition, /createMapViewportDiscoveryContext[\s\S]*Promise\.all\([\s\S]*mapProvider\.discoverStructured[\s\S]*eventProvider\.discover/);
  assert.doesNotMatch(screen, /set-demo|demoCandidates|ADELAIDE_DEMO_LOCATION/);
});

test('settled map movement distinguishes tiny motion from a material refresh area', () => {
  assert.equal(hasMeaningfulViewportChange(viewport, { ...viewport, latitude: viewport.latitude + 0.0002 }), false);
  assert.equal(hasMeaningfulViewportChange(viewport, { ...viewport, latitude: viewport.latitude + 0.03 }), true);
  assert.equal(hasMeaningfulViewportChange(viewport, { ...viewport, latitudeDelta: 0.04, longitudeDelta: 0.04 }), true);
});

test('only auth or a new load can invalidate provider results and live discovery has no Adelaide fallback', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /authToken !== authGeneration\.current[\s\S]*requestId !== loadGeneration\.current/);
  assert.doesNotMatch(screen, /viewportRequestGeneration/);
  assert.doesNotMatch(screen, /adelaide_fallback/);
  assert.match(screen, /const initialRegion: Region = \{ latitude: 0, longitude: 0/);
  assert.doesNotMatch(screen, /source: 'demo'|Adelaide Demo/);
});

test('viewport request remains bounded without a competing screen cache', async () => {
  const request = toNearbyViewportRequest(viewport);
  assert.equal(request.radiusMeters! >= 500 && request.radiusMeters! <= 20_000, true);
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.doesNotMatch(screen, /ViewportCacheEntry|findReusableViewport|cache\.current/);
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
  assert.match(screen, /onPress=\{\(\) => selectMarker\(identity, \{/);
  assert.match(screen, /<CandidateSourceSummary candidate=\{selected\} compact descriptionNumberOfLines=\{3\} showAction=\{false\} \/>/);
  assert.match(screen, />Get Directions</);
  assert.match(screen, />I’M IN</);
  assert.doesNotMatch(screen.match(/<Marker[\s\S]*?<\/Marker>/)?.[0] ?? '', /router\./);
});

test('selected preview stays compact below the centered pin', async () => {
  const [screen, sourceSummary] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/components/cards/CandidateSourceSummary.tsx'), 'utf8'),
  ]);
  const previewStyle = screen.match(/preview: \{[^\n]+/)?.[0] ?? '';
  assert.match(screen, /<CandidateSourceSummary candidate=\{selected\} compact descriptionNumberOfLines=\{3\} showAction=\{false\} \/>/);
  assert.doesNotMatch(screen, /previewMeta|selected\.category \? ` ·/);
  assert.match(sourceSummary, /showAction = true/);
  assert.match(sourceSummary, /action=\{showAction \? getCandidateAction\(candidate\) : undefined\}/);
  assert.doesNotMatch(previewStyle, /minHeight|maxHeight/);
  assert.match(previewStyle, /paddingHorizontal: spacing\.sm, paddingVertical: spacing\.xs/);
  assert.match(screen, /previewName: \{ \.\.\.typography\.bodyStrong/);
  assert.match(screen, /map\.current\.animateToRegion\(\{[\s\S]*\.\.\.mapState\.viewport,[\s\S]*\.\.\.coordinate/);
});

test('selected marker keeps stable identity and native pin geometry', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /key=\{identity\}/);
  assert.match(screen, /pinColor=\{mapState\.selectedCandidateId === identity \? colors\.coral : colors\.blue\}/);
  assert.match(screen, /coordinate=\{\{ latitude: candidate\.latitude, longitude: candidate\.longitude \}\}/);
  const marker = screen.match(/<Marker[\s\S]*?\/>/)?.[0] ?? '';
  assert.doesNotMatch(marker, /useLegacyPinView/);
  assert.match(marker, /onSelect=\{\(\) => suppressNativeMarkerSelection\(identity\)\}/);
  assert.doesNotMatch(marker, /identifier=|zIndex=|accessibilityState=|anchor=|image=|style=|transform|scale/);
  assert.doesNotMatch(screen, /Marker\.Animated|animatesDrop/);
  assert.match(screen, /const suppressNativeMarkerSelection = useCallback\(\(candidateId\?: string\) => \{/);
  assert.match(screen, /if \(Platform\.OS !== 'ios'\) return/);
  assert.match(screen, /markerRefs\.current\.forEach\(\(marker\) => marker\.hideCallout\(\)\)/);
  assert.match(screen, /requestAnimationFrame\(hideNativeSelection\)/);
  assert.match(screen, /suppressNativeMarkerSelection\(\);[\s\S]*type: 'select-candidate'/);
});

test('selecting a pin recenters it without treating camera motion as a new search area', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /selectedMarkerCenter\.current = coordinate/);
  assert.match(screen, /map\.current\.animateToRegion\(\{[\s\S]*\.\.\.mapState\.viewport,[\s\S]*\.\.\.coordinate,[\s\S]*\}, 350\)/);
  assert.match(screen, /Math\.abs\(next\.latitude - centeredMarker\.latitude\) < 0\.0005/);
  assert.match(screen, /type: 'viewport-settled', viewport: next, live: !settledOnSelection/);
});

test('iOS markers use native pins without image snapshots or tracking hacks', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /<Marker[\s\S]*pinColor=\{mapState\.selectedCandidateId === identity \? colors\.coral : colors\.blue\}/);
  assert.doesNotMatch(screen, /tracksViewChanges|markerWrapper|getAroundMeMarkerSnapshotKey|selectedMarker:\s*\{/);
  assert.doesNotMatch(screen, /<Marker[^/]*>\s*<View/);
  assert.match(screen, /const selectMarker = useCallback\(\([\s\S]*candidateId\?: string,[\s\S]*type: 'select-candidate'/);
  assert.match(screen, /mapState\.candidates\.find[\s\S]*mapState\.selectedCandidateId/);
});

test('Around Me has no marker image or asset preload dependency', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /\{mapState\.candidates\.map\(\(candidate\) =>/);
  assert.doesNotMatch(screen, /aroundMeMarkerAssets|preloadAroundMeMarkerAssets|markerAssetsReady|image=/);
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
    [bakery, airport, supermarket], now, 'Australia/Adelaide',
  ), {
    rawCandidateCount: 3,
    aroundMeCandidateCount: 1,
    excludedNonExperiential: 2,
    excludedTransportInfrastructure: 1,
    twentyFourHourEligibleCount: 1,
    raw24HourCandidateCount: 3,
    eligible24HourCandidateCount: 1,
    markerCandidateCount: 1,
    markerComponentCount: 1,
    nativePinCount: 1,
    initialMarkerRenderComplete: true,
  });
});

test('eligible candidates map directly to native pin counts', () => {
  const now = new Date('2030-08-20T10:00:00.000Z');
  const diagnostics = createAroundMeOpportunityDiagnostics([place], now, 'Australia/Adelaide');
  assert.equal(diagnostics.rawCandidateCount, 1);
  assert.equal(diagnostics.markerCandidateCount, 1);
  assert.equal(diagnostics.markerComponentCount, 1);
  assert.equal(diagnostics.nativePinCount, 1);
  assert.equal(diagnostics.initialMarkerRenderComplete, true);
});

test('selection changes never alter the stable marker tree or underlying image resource', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  const marker = screen.match(/<Marker[\s\S]*?\/>/)?.[0] ?? '';
  assert.match(marker, /key=\{identity\}/);
  assert.match(marker, /pinColor=\{mapState\.selectedCandidateId === identity \? colors\.coral : colors\.blue\}/);
  assert.match(marker, /coordinate=\{\{ latitude: candidate\.latitude, longitude: candidate\.longitude \}\}/);
  assert.doesNotMatch(marker, /identifier=|image=|zIndex=|accessibilityState=|selectedMarker/);
  assert.match(screen, /mapState\.candidates\.find/);
  assert.doesNotMatch(screen, /filter\([^\n]*selectedCandidateId|key=\{[^}]*selectedMarker/);
});

test('Around Me loads once automatically, then exposes explicit refresh for material map movement', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  const settledHandler = screen.match(/const onRegionSettled = \(next: Region\) => \{[\s\S]*?\n  \};/)?.[0] ?? '';
  assert.match(screen, /void retryPhysicalLocation\(token, true\)/);
  assert.match(screen, /mode === 'initial' \? 'initial' : 'refresh'/);
  assert.match(settledHandler, /type: 'viewport-settled'/);
  assert.doesNotMatch(settledHandler, /loadViewport/);
  assert.match(screen, /onPress=\{refreshCurrentViewport\}/);
  assert.match(screen, /loadViewport\(mapState\.viewport, mapState\.location, 'refresh', token\)/);
  assert.match(screen, /type: 'load-failed'/);
  assert.match(screen, /No open places or current events were found in this map area/);
  assert.match(screen, /acquisition\.providerMessages\[0\]/);
  assert.doesNotMatch(screen, /Some nearby discoveries could not be refreshed/);
});

test('Explore map styling matches the quiet reference without changing native pins', async () => {
  const hidden = SPONSAYS_AROUND_ME_MAP_STYLE.filter((rule) =>
    rule.stylers.some((styler) => styler.visibility === 'off'));
  assert.ok(hidden.some((rule) => rule.featureType === 'poi' && rule.elementType === 'labels'));
  assert.ok(hidden.some((rule) => rule.featureType === 'poi.business'));
  assert.ok(hidden.some((rule) => rule.featureType === 'transit' && rule.elementType === 'labels'));
  assert.ok(hidden.some((rule) => rule.featureType === 'administrative.land_parcel'));
  assert.ok(SPONSAYS_AROUND_ME_MAP_STYLE.some((rule) => rule.featureType === 'landscape' && rule.stylers.some((styler) => styler.color === '#FFF6E6')));
  assert.ok(SPONSAYS_AROUND_ME_MAP_STYLE.some((rule) => rule.featureType === 'road' && rule.elementType === 'geometry.fill' && rule.stylers.some((styler) => styler.color === '#FFFFFF')));
  assert.ok(SPONSAYS_AROUND_ME_MAP_STYLE.some((rule) => rule.featureType === 'road' && rule.elementType === 'geometry.stroke' && rule.stylers.some((styler) => styler.color === '#E6E9EE')));
  assert.ok(SPONSAYS_AROUND_ME_MAP_STYLE.some((rule) => rule.featureType === 'administrative.locality'));
  assert.ok(SPONSAYS_AROUND_ME_MAP_STYLE.some((rule) => rule.featureType === 'poi.park' && rule.stylers.some((styler) => styler.color === '#EAF2DE')));
  assert.ok(SPONSAYS_AROUND_ME_MAP_STYLE.some((rule) => rule.featureType === 'water' && rule.stylers.some((styler) => styler.color === '#DCEEFF')));

  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /customMapStyle=\{Platform\.OS === 'android' \? SPONSAYS_AROUND_ME_MAP_STYLE : undefined\}/);
  assert.match(screen, /mapType=\{Platform\.OS === 'ios' \? 'mutedStandard' : 'standard'\}/);
  assert.match(screen, /showsUserLocation=\{mapState\.location\.source === 'device'\}/);
  const marker = screen.match(/<Marker[\s\S]*?\/>/)?.[0] ?? '';
  assert.match(marker, /key=\{identity\}/);
  assert.match(marker, /coordinate=\{\{ latitude: candidate\.latitude, longitude: candidate\.longitude \}\}/);
  assert.match(marker, /pinColor=\{mapState\.selectedCandidateId === identity \? colors\.coral : colors\.blue\}/);
});

test('native live-user location is controlled only by physical device authority', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.match(screen, /showsUserLocation=\{mapState\.location\.source === 'device'\}/);
  assert.match(screen, /showsMyLocationButton=\{false\}/);
  assert.match(screen, /accessibilityLabel="Update current location and reload nearby results"/);
  assert.doesNotMatch(screen, /showsUserLocation=\{[^}]*selectedCandidateId/);
  assert.doesNotMatch(screen, /showsUserLocation=\{[^}]*candidates/);
  assert.doesNotMatch(screen, /showsUserLocation=\{[^}]*providerHealth/);
  assert.doesNotMatch(screen, /showsUserLocation=\{[^}]*refresh/);
  assert.doesNotMatch(screen, /watchPosition|userLocationMarker|customUserMarker/);
  const markers = screen.match(/<Marker[\s\S]*?\/>/g) ?? [];
  assert.ok(markers.length > 0);
  assert.ok(markers.every((marker) => /candidate\.latitude[\s\S]*candidate\.longitude/.test(marker)));
  const settledHandler = screen.match(/const onRegionSettled = \(next: Region\) => \{[\s\S]*?\n  \};/)?.[0] ?? '';
  assert.doesNotMatch(settledHandler, /set-location|animateToRegion|setCamera/);
  assert.doesNotMatch(screen, /source: 'demo'|Adelaide Demo|ADELAIDE_DEMO_LOCATION/);
});

test('initial load and current-location control both use a one-kilometre radius', async () => {
  const focused = createCurrentLocationViewport(viewport.latitude, viewport.longitude);
  const latitudeRadiusKm = focused.latitudeDelta * 111.32 / 2;
  const longitudeRadiusKm = focused.longitudeDelta * 111.32 *
    Math.cos(focused.latitude * Math.PI / 180) / 2;
  assert.ok(Math.abs(latitudeRadiusKm - CURRENT_LOCATION_VIEW_RADIUS_KM) < 0.001);
  assert.ok(Math.abs(longitudeRadiusKm - CURRENT_LOCATION_VIEW_RADIUS_KM) < 0.001);
  assert.equal(focused.latitude, viewport.latitude);
  assert.equal(focused.longitude, viewport.longitude);
  assert.equal(toNearbyViewportRequest(focused).radiusMeters, 1_000);

  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  assert.equal(CURRENT_LOCATION_VIEW_RADIUS_KM, 1);
  const reloadHandler = screen.match(/const reloadCurrentLocation = \(\) => \{[\s\S]*?\n  \};/)?.[0] ?? '';
  assert.match(reloadHandler, /retryPhysicalLocation\(token, false, 'focused-refresh'\)/);
  assert.doesNotMatch(reloadHandler, /mapState\.location\.latitude|mapState\.location\.longitude/);
  const locationSuccess = screen.match(/onSuccess: async \(nextLocation\) => \{[\s\S]*?\n      \},/)?.[0] ?? '';
  assert.match(locationSuccess, /createCurrentLocationViewport\([\s\S]*nextLocation\.latitude,[\s\S]*nextLocation\.longitude/);
  assert.match(locationSuccess, /map\.current\?\.animateToRegion\(nextRegion, 350\)/);
  assert.match(locationSuccess, /mode === 'initial' \? 'initial' : 'refresh'/);
  assert.doesNotMatch(locationSuccess, /latitudeDelta: 0\.08|longitudeDelta: 0\.08/);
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

test('Around Me captures one immutable decision clock for context and eligibility', async () => {
  const acquisition = await readFile(
    resolve(directory, '../src/features/discovery/aroundMeAcquisition.ts'),
    'utf8',
  );
  assert.equal((acquisition.match(/requestedAt \?\? new Date\(\)/g) ?? []).length, 1);
  assert.doesNotMatch(acquisition, /const evaluatedAt = requestedAt \?\? new Date\(\)/);
});

test('selected map pins retain canonical evidence and cross finalist validation before planning', async () => {
  const [screen, acquisition] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/aroundMeAcquisition.ts'), 'utf8'),
  ]);
  assert.match(acquisition, /canonicalCandidates/);
  assert.match(acquisition, /retainActivityCandidates/);
  assert.match(screen, /captureFinalistIdentitySnapshot/);
  assert.match(screen, /multiSourceDiscoveryPipeline\.finalValidate/);
  const planSelected = screen.match(/const planSelected = async \(\) => \{[\s\S]*?\n  \};/)?.[0] ?? '';
  assert.match(planSelected, /findActivityCandidate/);
  assert.match(planSelected, /finalValidate/);
});
