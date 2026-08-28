import type { DiscoveryCandidateKind } from '@/src/types/place';
import type { DiscoveryContext } from './context';
import type { ProviderHealth } from './providerTypes';
import {
  assessDistanceOnlyArrivalFeasibility,
  assessRouteArrivalFeasibility,
  isValidRoutePoint,
  type ArrivalFeasibility,
  type RouteIntelligenceErrorCode,
  type RouteIntelligenceProvider,
  type RouteIntelligenceResult,
  type RoutePoint,
  type RouteTravelMode,
} from './routeIntelligence';

export const MAX_ROUTE_FINALISTS = 3;
export const ROUTE_CACHE_TTL_MS = 5 * 60_000;
const ROUTE_DEPARTURE_BUCKET_MS = 5 * 60_000;

export interface RouteFeasibilityFinalist {
  readonly kind: DiscoveryCandidateKind;
  readonly destination: RoutePoint;
  readonly eventStartsAt?: string;
  readonly eventEndsAt?: string;
  readonly availableMinutes?: number;
  readonly distanceKm?: number;
}

export interface RouteFeasibilityDiagnostics {
  readonly provider: string;
  readonly travelMode: RouteTravelMode;
  readonly durationMinutes?: number;
  readonly distanceMeters?: number;
  readonly feasibility: boolean;
  readonly confidence: ArrivalFeasibility['confidence'];
  readonly source: ArrivalFeasibility['source'];
  readonly providerStatus: ProviderHealth;
  readonly latencyMs: number;
  readonly cacheHit: boolean;
  readonly errorCode?: RouteIntelligenceErrorCode;
}

export interface RouteFeasibilityEvaluation {
  readonly finalistIndex: number;
  readonly route?: RouteIntelligenceResult;
  readonly arrivalFeasibility: ArrivalFeasibility;
  readonly diagnostics: RouteFeasibilityDiagnostics;
}

export interface RouteFeasibilityCoordinatorResult {
  readonly evaluations: readonly RouteFeasibilityEvaluation[];
  readonly routeCalls: number;
  readonly budget: number;
  readonly authoritativeOrigin: boolean;
}

interface CachedRoute {
  readonly route: RouteIntelligenceResult;
  readonly expiresAt: number;
}

const coordinateBucket = (value: number): string => value.toFixed(3);

const routeCacheKey = (
  origin: RoutePoint,
  destination: RoutePoint,
  travelMode: RouteTravelMode,
  departureTime: string | undefined,
): string => {
  const departure = departureTime && Number.isFinite(Date.parse(departureTime))
    ? Math.floor(Date.parse(departureTime) / ROUTE_DEPARTURE_BUCKET_MS)
    : 'now';
  return [
    coordinateBucket(origin.latitude),
    coordinateBucket(origin.longitude),
    coordinateBucket(destination.latitude),
    coordinateBucket(destination.longitude),
    travelMode,
    departure,
  ].join(':');
};

export class RouteResultMemoryCache {
  private readonly entries = new Map<string, CachedRoute>();

  constructor(
    private readonly ttlMs = ROUTE_CACHE_TTL_MS,
    private readonly now: () => number = () => Date.now(),
  ) {}

  get(
    origin: RoutePoint,
    destination: RoutePoint,
    travelMode: RouteTravelMode,
    departureTime?: string,
  ): RouteIntelligenceResult | undefined {
    const key = routeCacheKey(origin, destination, travelMode, departureTime);
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.route;
  }

  set(
    origin: RoutePoint,
    destination: RoutePoint,
    travelMode: RouteTravelMode,
    route: RouteIntelligenceResult,
    departureTime?: string,
  ): void {
    const key = routeCacheKey(origin, destination, travelMode, departureTime);
    this.entries.set(key, { route, expiresAt: this.now() + this.ttlMs });
  }

  clear(): void {
    this.entries.clear();
  }
}

const defaultRouteCache = new RouteResultMemoryCache();

export const getAuthoritativePhysicalRouteOrigin = (
  context: DiscoveryContext,
): RoutePoint | undefined => {
  if (context.locationMode !== 'CURRENT' || context.searchCenter.source !== 'device') return undefined;
  const origin = {
    latitude: context.searchCenter.latitude,
    longitude: context.searchCenter.longitude,
  };
  return isValidRoutePoint(origin) ? origin : undefined;
};

const distanceFallback = (
  finalist: RouteFeasibilityFinalist,
  maximumDistanceKm: number,
): ArrivalFeasibility => assessDistanceOnlyArrivalFeasibility({
  availableMinutes: finalist.availableMinutes,
  distanceKm: finalist.distanceKm,
  maximumDistanceKm,
});

const fallbackEvaluation = ({
  finalist,
  finalistIndex,
  travelMode,
  maximumDistanceKm,
  provider,
  providerStatus,
  latencyMs = 0,
  errorCode = 'ROUTE_UNAVAILABLE',
}: {
  finalist: RouteFeasibilityFinalist;
  finalistIndex: number;
  travelMode: RouteTravelMode;
  maximumDistanceKm: number;
  provider: string;
  providerStatus: ProviderHealth;
  latencyMs?: number;
  errorCode?: RouteIntelligenceErrorCode;
}): RouteFeasibilityEvaluation => {
  const arrivalFeasibility = distanceFallback(finalist, maximumDistanceKm);
  return {
    finalistIndex,
    arrivalFeasibility,
    diagnostics: {
      provider,
      travelMode,
      feasibility: arrivalFeasibility.feasible,
      confidence: arrivalFeasibility.confidence,
      source: arrivalFeasibility.source,
      providerStatus,
      latencyMs,
      cacheHit: false,
      errorCode,
    },
  };
};

const successfulEvaluation = ({
  finalist,
  finalistIndex,
  route,
  requestedDateTime,
  safetyBufferMinutes,
  providerStatus,
  latencyMs,
  cacheHit,
}: {
  finalist: RouteFeasibilityFinalist;
  finalistIndex: number;
  route: RouteIntelligenceResult;
  requestedDateTime: string;
  safetyBufferMinutes?: number;
  providerStatus: ProviderHealth;
  latencyMs: number;
  cacheHit: boolean;
}): RouteFeasibilityEvaluation => {
  const arrivalFeasibility = assessRouteArrivalFeasibility({
    route,
    candidateKind: finalist.kind,
    eventStartsAt: finalist.eventStartsAt,
    eventEndsAt: finalist.eventEndsAt,
    availableMinutes: finalist.availableMinutes,
    requestedDateTime,
    ...(safetyBufferMinutes !== undefined ? { safetyBufferMinutes } : {}),
  });
  return {
    finalistIndex,
    route,
    arrivalFeasibility,
    diagnostics: {
      provider: route.provider,
      travelMode: route.travelMode,
      durationMinutes: route.durationMinutes,
      distanceMeters: route.distanceMeters,
      feasibility: arrivalFeasibility.feasible,
      confidence: arrivalFeasibility.confidence,
      source: arrivalFeasibility.source,
      providerStatus,
      latencyMs,
      cacheHit,
    },
  };
};

/**
 * Produces route evidence for no more than three finalists. This coordinator is
 * intentionally not imported by Do or Around Me until Task 4E owns activation.
 */
export const evaluateRouteFeasibility = async ({
  context,
  finalists,
  provider,
  travelMode,
  departureTime,
  requestedDateTime = context.requestedDateTime,
  safetyBufferMinutes,
  maximumDistanceKm,
  cache = defaultRouteCache,
  maximumFinalists = MAX_ROUTE_FINALISTS,
}: {
  context: DiscoveryContext;
  finalists: readonly RouteFeasibilityFinalist[];
  provider: RouteIntelligenceProvider;
  travelMode: RouteTravelMode;
  departureTime?: string;
  requestedDateTime?: string;
  safetyBufferMinutes?: number;
  maximumDistanceKm: number;
  cache?: RouteResultMemoryCache;
  maximumFinalists?: number;
}): Promise<RouteFeasibilityCoordinatorResult> => {
  const origin = getAuthoritativePhysicalRouteOrigin(context);
  const requestedBudget = Number.isFinite(maximumFinalists)
    ? Math.max(0, Math.floor(maximumFinalists))
    : MAX_ROUTE_FINALISTS;
  const budget = Math.min(MAX_ROUTE_FINALISTS, requestedBudget);
  let routeCalls = 0;
  const evaluations: RouteFeasibilityEvaluation[] = [];

  for (const [finalistIndex, finalist] of finalists.entries()) {
    if (!origin || provider.status !== 'available' || !isValidRoutePoint(finalist.destination) ||
      finalistIndex >= budget) {
      evaluations.push(fallbackEvaluation({
        finalist,
        finalistIndex,
        travelMode,
        maximumDistanceKm,
        provider: provider.id,
        providerStatus: provider.status === 'available' ? 'UNAVAILABLE' : 'MISCONFIGURED',
      }));
      continue;
    }

    const cached = cache.get(origin, finalist.destination, travelMode, departureTime);
    if (cached) {
      evaluations.push(successfulEvaluation({
        finalist,
        finalistIndex,
        route: cached,
        requestedDateTime,
        safetyBufferMinutes,
        providerStatus: 'HEALTHY',
        latencyMs: 0,
        cacheHit: true,
      }));
      continue;
    }

    routeCalls += 1;
    const response = await provider.getRoute({
      origin,
      destination: finalist.destination,
      travelMode,
      ...(departureTime ? { departureTime } : {}),
    });
    if (response.status === 'FAILED') {
      evaluations.push(fallbackEvaluation({
        finalist,
        finalistIndex,
        travelMode,
        maximumDistanceKm,
        provider: provider.id,
        providerStatus: response.providerStatus,
        latencyMs: response.latencyMs,
        errorCode: response.errorCode,
      }));
      continue;
    }
    cache.set(origin, finalist.destination, travelMode, response.route, departureTime);
    evaluations.push(successfulEvaluation({
      finalist,
      finalistIndex,
      route: response.route,
      requestedDateTime,
      safetyBufferMinutes,
      providerStatus: response.providerStatus,
      latencyMs: response.latencyMs,
      cacheHit: false,
    }));
  }

  return { evaluations, routeCalls, budget, authoritativeOrigin: Boolean(origin) };
};
