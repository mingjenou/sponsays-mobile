import type { ProviderHealth } from './providerTypes';
import {
  isValidRoutePoint,
  type RouteIntelligenceErrorCode,
  type RouteIntelligenceProvider,
  type RouteIntelligenceProviderResponse,
  type RouteIntelligenceRequest,
  type RouteIntelligenceResult,
  type RouteTravelMode,
} from './routeIntelligence';

interface FunctionInvocationResult {
  readonly data: unknown;
  readonly error: unknown;
}

export interface SupabaseRouteIntelligenceDependencies {
  readonly invoke?: (
    name: 'compute-route',
    options: { body: Readonly<Record<string, unknown>> },
  ) => Promise<FunctionInvocationResult>;
  readonly now?: () => number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const safeProviderHealth = (value: unknown): ProviderHealth =>
  value === 'HEALTHY' || value === 'DEGRADED' || value === 'UNAVAILABLE' || value === 'MISCONFIGURED'
    ? value
    : 'UNAVAILABLE';

const safeErrorCode = (value: unknown): RouteIntelligenceErrorCode => {
  const codes: readonly RouteIntelligenceErrorCode[] = [
    'UNAUTHENTICATED',
    'INVALID_REQUEST',
    'PROVIDER_NOT_CONFIGURED',
    'PROVIDER_RATE_LIMITED',
    'PROVIDER_TIMEOUT',
    'PROVIDER_ERROR',
    'ROUTE_UNAVAILABLE',
  ];
  return typeof value === 'string' && codes.includes(value as RouteIntelligenceErrorCode)
    ? value as RouteIntelligenceErrorCode
    : 'PROVIDER_ERROR';
};

const validTimestamp = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : undefined;
};

const validTravelMode = (value: unknown): value is RouteTravelMode =>
  value === 'DRIVE' || value === 'WALK' || value === 'BICYCLE' || value === 'TRANSIT';

export const parseRouteFunctionPayload = (payload: unknown): RouteIntelligenceResult | undefined => {
  if (!isRecord(payload) || !isRecord(payload.route)) return undefined;
  const route = payload.route;
  const distanceMeters = route.distanceMeters;
  const durationMinutes = route.durationMinutes;
  const travelMode = route.travelMode;
  const arrivalTime = route.arrivalTime === undefined ? undefined : validTimestamp(route.arrivalTime);
  const requestedAt = route.requestedAt === undefined ? undefined : validTimestamp(route.requestedAt);
  if (typeof distanceMeters !== 'number' || !Number.isInteger(distanceMeters) || distanceMeters < 0 ||
    typeof durationMinutes !== 'number' || !Number.isInteger(durationMinutes) || durationMinutes < 0 ||
    !validTravelMode(travelMode) || route.provider !== 'google-routes' ||
    (route.arrivalTime !== undefined && !arrivalTime) ||
    (route.requestedAt !== undefined && !requestedAt)) return undefined;
  return {
    distanceMeters,
    durationMinutes,
    travelMode,
    provider: 'google-routes',
    ...(arrivalTime ? { arrivalTime } : {}),
    ...(requestedAt ? { requestedAt } : {}),
  };
};

const defaultInvoke = async (
  name: 'compute-route',
  options: { body: Readonly<Record<string, unknown>> },
): Promise<FunctionInvocationResult> => {
  const [{ supabase }, { withRequestTimeout }] = await Promise.all([
    import('../../services/supabase/client'),
    import('../../services/supabase/service'),
  ]);
  if (!supabase) {
    return {
      data: {
        error: { code: 'PROVIDER_NOT_CONFIGURED' },
        health: 'MISCONFIGURED',
      },
      error: new Error('Route provider is not configured.'),
    };
  }
  return withRequestTimeout(supabase.functions.invoke(name, options), 'compute-route');
};

const errorPayloadFrom = async (data: unknown, error: unknown): Promise<Record<string, unknown> | undefined> => {
  if (isRecord(data) && isRecord(data.error)) return data;
  if (isRecord(error) && error.context instanceof Response) {
    try {
      const payload: unknown = await error.context.clone().json();
      return isRecord(payload) ? payload : undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
};

const invalidRequest = (latencyMs: number): RouteIntelligenceProviderResponse => ({
  status: 'FAILED',
  errorCode: 'INVALID_REQUEST',
  providerStatus: 'DEGRADED',
  latencyMs,
});

export class SupabaseRouteIntelligenceProvider implements RouteIntelligenceProvider {
  readonly id = 'google-routes';
  readonly status = 'available' as const;

  private readonly invoke: NonNullable<SupabaseRouteIntelligenceDependencies['invoke']>;
  private readonly now: () => number;

  constructor(dependencies: SupabaseRouteIntelligenceDependencies = {}) {
    this.invoke = dependencies.invoke ?? defaultInvoke;
    this.now = dependencies.now ?? (() => Date.now());
  }

  async getRoute(request: RouteIntelligenceRequest): Promise<RouteIntelligenceProviderResponse> {
    const startedAt = this.now();
    const validDeparture = request.departureTime === undefined || Number.isFinite(Date.parse(request.departureTime));
    if (!isValidRoutePoint(request.origin) || !isValidRoutePoint(request.destination) || !validDeparture ||
      !validTravelMode(request.travelMode)) return invalidRequest(this.now() - startedAt);

    const body: Readonly<Record<string, unknown>> = {
      origin: request.origin,
      destination: request.destination,
      travelMode: request.travelMode,
      ...(request.departureTime ? { departureTime: request.departureTime } : {}),
    };
    try {
      const response = await this.invoke('compute-route', { body });
      const route = parseRouteFunctionPayload(response.data);
      if (!response.error && route) {
        const payload = isRecord(response.data) ? response.data : undefined;
        return {
          status: 'SUCCESS',
          route,
          providerStatus: safeProviderHealth(payload?.health),
          latencyMs: this.now() - startedAt,
        };
      }
      const payload = await errorPayloadFrom(response.data, response.error);
      const safeError = payload && isRecord(payload.error) ? payload.error : undefined;
      return {
        status: 'FAILED',
        errorCode: safeErrorCode(safeError?.code),
        providerStatus: safeProviderHealth(payload?.health),
        latencyMs: this.now() - startedAt,
      };
    } catch (error) {
      const timedOut = error instanceof Error && /timed out/i.test(error.message);
      return {
        status: 'FAILED',
        errorCode: timedOut ? 'PROVIDER_TIMEOUT' : 'PROVIDER_ERROR',
        providerStatus: timedOut ? 'DEGRADED' : 'UNAVAILABLE',
        latencyMs: this.now() - startedAt,
      };
    }
  }
}
