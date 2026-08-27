import type { DiscoveryCandidateKind } from '@/src/types/place';
import type { ProviderHealth } from './providerTypes';

export type RouteTravelMode = 'DRIVE' | 'WALK' | 'BICYCLE' | 'TRANSIT';

export interface RoutePoint {
  latitude: number;
  longitude: number;
}

export const isValidRoutePoint = (point: RoutePoint): boolean =>
  Number.isFinite(point.latitude) && point.latitude >= -90 && point.latitude <= 90 &&
  Number.isFinite(point.longitude) && point.longitude >= -180 && point.longitude <= 180;

export interface RouteIntelligenceRequest {
  origin: RoutePoint;
  destination: RoutePoint;
  travelMode: RouteTravelMode;
  departureTime?: string;
}

export interface RouteIntelligenceResult {
  distanceMeters: number;
  durationMinutes: number;
  arrivalTime?: string;
  requestedAt?: string;
  travelMode: RouteTravelMode;
  provider: string;
}

export type RouteIntelligenceErrorCode =
  | 'UNAUTHENTICATED'
  | 'INVALID_REQUEST'
  | 'PROVIDER_NOT_CONFIGURED'
  | 'PROVIDER_RATE_LIMITED'
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_ERROR'
  | 'ROUTE_UNAVAILABLE';

export type RouteIntelligenceProviderResponse =
  | {
      status: 'SUCCESS';
      route: RouteIntelligenceResult;
      providerStatus: ProviderHealth;
      latencyMs: number;
    }
  | {
      status: 'FAILED';
      errorCode: RouteIntelligenceErrorCode;
      providerStatus: ProviderHealth;
      latencyMs: number;
    };

export interface RouteIntelligenceProvider {
  id: string;
  status: 'disabled' | 'available';
  getRoute(request: RouteIntelligenceRequest): Promise<RouteIntelligenceProviderResponse>;
}

export type ArrivalFeasibilityConfidence = 'HIGH' | 'LOW' | 'UNKNOWN';
export type ArrivalFeasibilitySource = 'ROUTE' | 'DISTANCE_BOUND' | 'NONE';

export interface ArrivalFeasibility {
  feasible: boolean;
  estimatedTravelMinutes?: number;
  arrivalAt?: string;
  remainingUsableMinutes?: number;
  confidence: ArrivalFeasibilityConfidence;
  source: ArrivalFeasibilitySource;
}

export const MAX_ONE_HOUR_DISTANCE_KM = 12;
export const DEFAULT_ROUTE_SAFETY_BUFFER_MINUTES = 10;

/**
 * Existing recommendation eligibility and route-provider failures retain this
 * conservative fallback. It never invents travel minutes from straight-line distance.
 */
export const assessDistanceOnlyArrivalFeasibility = ({
  availableMinutes,
  distanceKm,
  maximumDistanceKm,
}: {
  availableMinutes?: number;
  distanceKm?: number;
  maximumDistanceKm: number;
}): ArrivalFeasibility => {
  if (distanceKm === undefined || !Number.isFinite(distanceKm)) {
    return { feasible: true, confidence: 'UNKNOWN', source: 'NONE' };
  }
  if (distanceKm > maximumDistanceKm) {
    return { feasible: false, confidence: 'HIGH', source: 'DISTANCE_BOUND' };
  }
  if (availableMinutes !== undefined && availableMinutes <= 60 && distanceKm > MAX_ONE_HOUR_DISTANCE_KM) {
    return { feasible: false, confidence: 'LOW', source: 'DISTANCE_BOUND' };
  }
  return { feasible: true, confidence: 'LOW', source: 'DISTANCE_BOUND' };
};

const validTimestamp = (value: string | undefined): number | undefined => {
  if (!value) return undefined;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : undefined;
};

const routeArrivalAt = (
  route: RouteIntelligenceResult,
  requestedDateTime: string,
): number | undefined => {
  const providerArrival = validTimestamp(route.arrivalTime);
  if (providerArrival !== undefined) return providerArrival;
  const departure = validTimestamp(route.requestedAt) ?? validTimestamp(requestedDateTime);
  return departure === undefined ? undefined : departure + route.durationMinutes * 60_000;
};

/**
 * Assesses evidence for one explicitly evaluated travel mode. It does not claim
 * that mode is the user's preference and is not wired to recommendation filters.
 */
export const assessRouteArrivalFeasibility = ({
  route,
  candidateKind,
  eventStartsAt,
  eventEndsAt,
  availableMinutes,
  requestedDateTime,
  safetyBufferMinutes = DEFAULT_ROUTE_SAFETY_BUFFER_MINUTES,
}: {
  route: RouteIntelligenceResult;
  candidateKind: DiscoveryCandidateKind;
  eventStartsAt?: string;
  eventEndsAt?: string;
  availableMinutes?: number;
  requestedDateTime: string;
  safetyBufferMinutes?: number;
}): ArrivalFeasibility => {
  const buffer = Number.isFinite(safetyBufferMinutes)
    ? Math.max(0, Math.floor(safetyBufferMinutes))
    : DEFAULT_ROUTE_SAFETY_BUFFER_MINUTES;
  const arrivalAt = routeArrivalAt(route, requestedDateTime);
  const arrivalTime = arrivalAt === undefined ? undefined : new Date(arrivalAt).toISOString();
  const base = {
    estimatedTravelMinutes: route.durationMinutes,
    ...(arrivalTime ? { arrivalAt: arrivalTime } : {}),
    source: 'ROUTE' as const,
  };

  if (candidateKind === 'EVENT') {
    const eventStart = validTimestamp(eventStartsAt);
    if (arrivalAt === undefined || eventStart === undefined) {
      return { ...base, feasible: true, confidence: 'UNKNOWN' };
    }
    const bufferedArrival = arrivalAt + buffer * 60_000;
    const eventEnd = validTimestamp(eventEndsAt);
    const remainingUsableMinutes = eventEnd !== undefined && eventEnd >= eventStart
      ? Math.max(0, Math.floor((eventEnd - Math.max(eventStart, bufferedArrival)) / 60_000))
      : undefined;
    return {
      ...base,
      feasible: bufferedArrival <= eventStart,
      ...(remainingUsableMinutes !== undefined ? { remainingUsableMinutes } : {}),
      confidence: 'HIGH',
    };
  }

  if (availableMinutes === undefined || !Number.isFinite(availableMinutes)) {
    return { ...base, feasible: true, confidence: 'HIGH' };
  }
  const remainingUsableMinutes = Math.max(
    0,
    Math.floor(availableMinutes) - route.durationMinutes - buffer,
  );
  return {
    ...base,
    feasible: remainingUsableMinutes > 0,
    remainingUsableMinutes,
    confidence: 'HIGH',
  };
};

/** Safe disabled adapter retained for call sites that do not activate route intelligence. */
export const disabledRouteIntelligenceProvider: RouteIntelligenceProvider = {
  id: 'disabled-route-intelligence',
  status: 'disabled',
  async getRoute() {
    return {
      status: 'FAILED',
      errorCode: 'ROUTE_UNAVAILABLE',
      providerStatus: 'UNAVAILABLE',
      latencyMs: 0,
    };
  },
};
