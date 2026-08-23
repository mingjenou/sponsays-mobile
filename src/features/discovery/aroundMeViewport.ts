import type { DiscoveryCandidate } from '@/src/types/place';
import { isEventCandidate } from '@/src/types/place';
import { dedupeDiscoveryCandidates } from './deduplication';
import { distanceInKm } from './googlePlaces';
import {
  MAX_NEARBY_RADIUS_METERS,
  MAX_NEARBY_RESULTS,
  type NearbyRequest,
} from './nearbyPlaces';
import {
  assessWhatsOnNowCandidate,
  DEFAULT_WHATS_ON_NOW_CONTROLS,
} from './whatsOnNow';

export interface MapViewport {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

export interface ViewportCacheEntry {
  viewport: MapViewport;
  candidates: DiscoveryCandidate[];
  loadedAt: number;
}

export const AROUND_ME_DEBOUNCE_MS = 800;
export const AROUND_ME_CACHE_TTL_MS = 10 * 60_000;
export const AROUND_ME_EVENT_HORIZON_MINUTES = DEFAULT_WHATS_ON_NOW_CONTROLS.nowWindowMinutes;
export const MAX_AROUND_ME_VISIBLE_CANDIDATES = 40;
export const AROUND_ME_MARKER_SIZE = 32;
export const AROUND_ME_SELECTED_MARKER_SIZE = 40;
export const AROUND_ME_MARKER_WRAPPER_SIZE = 64;
export const AROUND_ME_MARKER_BOTTOM_INSET = 10;
export const AROUND_ME_MARKER_TRACKING_MS = 250;
export const AROUND_ME_MARKER_ANCHOR = {
  x: 0.5,
  y: (AROUND_ME_MARKER_WRAPPER_SIZE - AROUND_ME_MARKER_BOTTOM_INSET) / AROUND_ME_MARKER_WRAPPER_SIZE,
};
export const getAroundMeMarkerAnchor = (): { x: number; y: number } => AROUND_ME_MARKER_ANCHOR;
export const getAroundMeMarkerZIndex = (selected: boolean): number => selected ? 3 : 1;
export const getMarkerIdentitiesToTrack = (previous?: string, next?: string): string[] =>
  [...new Set([previous, next].filter((identity): identity is string => Boolean(identity)))];

const viewportRadiusMeters = (viewport: MapViewport): number => {
  const latitudeRadius = Math.abs(viewport.latitudeDelta) * 111_320 / 2;
  const longitudeRadius = Math.abs(viewport.longitudeDelta) * 111_320 * Math.cos(viewport.latitude * Math.PI / 180) / 2;
  return Math.min(MAX_NEARBY_RADIUS_METERS, Math.max(500, Math.ceil(Math.max(latitudeRadius, longitudeRadius))));
};

export const toNearbyViewportRequest = (viewport: MapViewport): NearbyRequest => ({
  latitude: viewport.latitude,
  longitude: viewport.longitude,
  radiusMeters: viewportRadiusMeters(viewport),
  maxCandidates: MAX_NEARBY_RESULTS,
  requireConfirmedOpenNow: true,
});

export const hasMeaningfulViewportChange = (
  previous: MapViewport | undefined,
  next: MapViewport,
): boolean => {
  if (!previous) return true;
  const centerMovementMeters = distanceInKm(previous.latitude, previous.longitude, next.latitude, next.longitude) * 1_000;
  const materialCenterMovement = Math.max(400, viewportRadiusMeters(previous) * 0.25);
  const latitudeZoomChange = Math.abs(next.latitudeDelta - previous.latitudeDelta) / Math.max(previous.latitudeDelta, 0.0001);
  const longitudeZoomChange = Math.abs(next.longitudeDelta - previous.longitudeDelta) / Math.max(previous.longitudeDelta, 0.0001);
  return centerMovementMeters >= materialCenterMovement || latitudeZoomChange >= 0.25 || longitudeZoomChange >= 0.25;
};

export const findReusableViewport = (
  cache: ViewportCacheEntry[],
  viewport: MapViewport,
  now = Date.now(),
): ViewportCacheEntry | undefined => cache.find((entry) =>
  now - entry.loadedAt <= AROUND_ME_CACHE_TTL_MS && !hasMeaningfulViewportChange(entry.viewport, viewport));

export const isExpiredMapEvent = (candidate: DiscoveryCandidate, now = new Date()): boolean => {
  if (!isEventCandidate(candidate)) return false;
  const lastRelevantTime = Date.parse(candidate.endsAt ?? candidate.startsAt);
  return !Number.isFinite(lastRelevantTime) || lastRelevantTime < now.getTime();
};

export const isAroundMeCandidateVisible = (candidate: DiscoveryCandidate, now = new Date()): boolean =>
  assessWhatsOnNowCandidate(candidate, now).eligible;

export const mergeAroundMeCandidates = (
  existing: DiscoveryCandidate[],
  incoming: DiscoveryCandidate[],
  now = new Date(),
): DiscoveryCandidate[] => dedupeDiscoveryCandidates([...incoming, ...existing])
  .filter((candidate) => isAroundMeCandidateVisible(candidate, now))
  .slice(0, MAX_AROUND_ME_VISIBLE_CANDIDATES);

export const mapMarkerClass = (candidate: DiscoveryCandidate): 'place' | 'event' | 'activity' =>
  isEventCandidate(candidate) ? 'event' : candidate.kind === 'ACTIVITY' ? 'activity' : 'place';

export const getMapPlanTimeOptions = (now = new Date()): { label: string; value: string }[] => {
  const inOneHour = new Date(now.getTime() + 60 * 60_000);
  inOneHour.setMinutes(inOneHour.getMinutes() < 30 ? 30 : 60, 0, 0);

  const tonight = new Date(now);
  tonight.setHours(18, 30, 0, 0);
  if (tonight.getTime() <= now.getTime()) tonight.setDate(tonight.getDate() + 1);

  const tomorrowMorning = new Date(now);
  tomorrowMorning.setDate(tomorrowMorning.getDate() + 1);
  tomorrowMorning.setHours(10, 0, 0, 0);

  return [
    { label: 'In about an hour', value: inOneHour.toISOString() },
    { label: 'Tonight · 6:30 pm', value: tonight.toISOString() },
    { label: 'Tomorrow · 10:00 am', value: tomorrowMorning.toISOString() },
  ];
};
