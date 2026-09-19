import type { DiscoveryCandidate } from '@/src/types/place';
import { isEventCandidate } from '@/src/types/place';
import { dedupeDiscoveryCandidates } from './deduplication';
import { isExplorationSuitable, isTransportInfrastructure } from './explorationSuitability';
import { distanceInKm } from './googlePlaces';
import { isTwentyFourHourPlace } from './placeAvailability';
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
  timeZone?: string;
  loadedAt: number;
}

export const AROUND_ME_CACHE_TTL_MS = 10 * 60_000;
export const AROUND_ME_EVENT_HORIZON_MINUTES = DEFAULT_WHATS_ON_NOW_CONTROLS.nowWindowMinutes;
export const MAX_AROUND_ME_VISIBLE_CANDIDATES = 40;
export const CURRENT_LOCATION_VIEW_RADIUS_KM = 1;
export const AROUND_ME_MARKER_ANCHOR = {
  x: 0.5,
  y: 0.84375,
};
export const getAroundMeMarkerAnchor = (): { x: number; y: number } => AROUND_ME_MARKER_ANCHOR;
export const getAroundMeMarkerZIndex = (selected: boolean): number => selected ? 3 : 1;

const KM_PER_LATITUDE_DEGREE = 111.32;

export const createCurrentLocationViewport = (
  latitude: number,
  longitude: number,
): MapViewport => {
  const diameterKm = CURRENT_LOCATION_VIEW_RADIUS_KM * 2;
  const longitudeScale = Math.max(0.01, Math.abs(Math.cos(latitude * Math.PI / 180)));
  return {
    latitude,
    longitude,
    latitudeDelta: diameterKm / KM_PER_LATITUDE_DEGREE,
    longitudeDelta: Math.min(360, diameterKm / (KM_PER_LATITUDE_DEGREE * longitudeScale)),
  };
};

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

export const isAroundMeCandidateVisible = (
  candidate: DiscoveryCandidate,
  now = new Date(),
  timeZone?: string,
): boolean => isExplorationSuitable(candidate) &&
  assessWhatsOnNowCandidate(candidate, now, DEFAULT_WHATS_ON_NOW_CONTROLS, timeZone).eligible;

export const createAroundMeOpportunityDiagnostics = (
  candidates: readonly DiscoveryCandidate[],
  requestedAt: Date,
  timeZone: string | undefined,
) => {
  const visible = candidates.filter((candidate) => isAroundMeCandidateVisible(candidate, requestedAt, timeZone));
  const raw24HourCandidateCount = timeZone
    ? candidates.filter((candidate) => !isEventCandidate(candidate) &&
        isTwentyFourHourPlace(candidate, requestedAt.toISOString(), timeZone)).length
    : 0;
  const eligible24HourCandidateCount = timeZone
    ? visible.filter((candidate) => !isEventCandidate(candidate) &&
        isTwentyFourHourPlace(candidate, requestedAt.toISOString(), timeZone)).length
    : 0;
  return {
    rawCandidateCount: candidates.length,
    aroundMeCandidateCount: visible.length,
    excludedNonExperiential: candidates.filter((candidate) => !isExplorationSuitable(candidate)).length,
    excludedTransportInfrastructure: candidates.filter((candidate) =>
      !isEventCandidate(candidate) && isTransportInfrastructure(candidate)).length,
    twentyFourHourEligibleCount: eligible24HourCandidateCount,
    raw24HourCandidateCount,
    eligible24HourCandidateCount,
    markerCandidateCount: visible.length,
    markerComponentCount: visible.length,
    nativePinCount: visible.length,
    initialMarkerRenderComplete: visible.length > 0,
  };
};

export const mergeAroundMeCandidates = (
  existing: DiscoveryCandidate[],
  incoming: DiscoveryCandidate[],
  now = new Date(),
  timeZone?: string,
): DiscoveryCandidate[] => dedupeDiscoveryCandidates([...incoming, ...existing])
  .filter((candidate) => isAroundMeCandidateVisible(candidate, now, timeZone))
  .slice(0, MAX_AROUND_ME_VISIBLE_CANDIDATES);

export const mapMarkerClass = (candidate: DiscoveryCandidate): 'place' | 'event' | 'activity' =>
  isEventCandidate(candidate) ? 'event' : candidate.kind === 'ACTIVITY' ? 'activity' : 'place';
