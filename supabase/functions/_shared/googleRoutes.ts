export const GOOGLE_ROUTES_ENDPOINT = 'https://routes.googleapis.com/directions/v2:computeRoutes';
export const GOOGLE_ROUTES_FIELD_MASK = 'routes.duration,routes.distanceMeters';
export const GOOGLE_ROUTES_UPSTREAM_TIMEOUT_MS = 8_000;

export type GoogleRouteTravelMode = 'DRIVE' | 'WALK' | 'BICYCLE' | 'TRANSIT';

export interface GoogleRoutePoint {
  readonly latitude: number;
  readonly longitude: number;
}

export interface GoogleRouteRequest {
  readonly origin: GoogleRoutePoint;
  readonly destination: GoogleRoutePoint;
  readonly travelMode: GoogleRouteTravelMode;
  readonly departureTime?: string;
}

export type GoogleRouteValidationResult =
  | { readonly ok: true; readonly value: GoogleRouteRequest }
  | { readonly ok: false; readonly code: 'INVALID_REQUEST'; readonly message: string };

export type GoogleRouteExecutionResult =
  | {
      readonly ok: true;
      readonly route: {
        readonly distanceMeters: number;
        readonly durationMinutes: number;
        readonly arrivalTime: string;
        readonly requestedAt: string;
        readonly travelMode: GoogleRouteTravelMode;
        readonly provider: 'google-routes';
      };
    }
  | {
      readonly ok: false;
      readonly code:
        | 'PROVIDER_RATE_LIMITED'
        | 'PROVIDER_TIMEOUT'
        | 'PROVIDER_ERROR'
        | 'ROUTE_UNAVAILABLE';
      readonly message: string;
      readonly status: 404 | 429 | 502 | 504;
    };

interface GoogleRouteExecutionDependencies {
  readonly fetcher?: typeof fetch;
  readonly now?: () => Date;
  readonly timeoutMs?: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasOnlyKeys = (value: Record<string, unknown>, allowed: readonly string[]): boolean =>
  Object.keys(value).every((key) => allowed.includes(key));

const validatedPoint = (value: unknown): GoogleRoutePoint | undefined => {
  if (!isRecord(value) || !hasOnlyKeys(value, ['latitude', 'longitude'])) return undefined;
  const { latitude, longitude } = value;
  if (typeof latitude !== 'number' || typeof longitude !== 'number' ||
    !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
    !Number.isFinite(longitude) || longitude < -180 || longitude > 180) return undefined;
  return { latitude, longitude };
};

const normalizedTimestamp = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || value.length > 40 ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return undefined;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : undefined;
};

export const validateGoogleRouteRequest = (input: unknown): GoogleRouteValidationResult => {
  if (!isRecord(input) || !hasOnlyKeys(input, ['origin', 'destination', 'travelMode', 'departureTime'])) {
    return { ok: false, code: 'INVALID_REQUEST', message: 'The route request is invalid.' };
  }
  const origin = validatedPoint(input.origin);
  const destination = validatedPoint(input.destination);
  const travelMode = input.travelMode;
  const departureTime = input.departureTime === undefined
    ? undefined
    : normalizedTimestamp(input.departureTime);
  if (!origin || !destination ||
    !(['DRIVE', 'WALK', 'BICYCLE', 'TRANSIT'] as const).includes(travelMode as GoogleRouteTravelMode) ||
    (input.departureTime !== undefined && !departureTime)) {
    return { ok: false, code: 'INVALID_REQUEST', message: 'The route request is invalid.' };
  }
  return {
    ok: true,
    value: {
      origin,
      destination,
      travelMode: travelMode as GoogleRouteTravelMode,
      ...(departureTime ? { departureTime } : {}),
    },
  };
};

export const buildGoogleRouteRequestBody = (
  request: GoogleRouteRequest,
): Readonly<Record<string, unknown>> => ({
  origin: { location: { latLng: request.origin } },
  destination: { location: { latLng: request.destination } },
  travelMode: request.travelMode,
  ...(request.travelMode === 'DRIVE' ? { routingPreference: 'TRAFFIC_AWARE' } : {}),
  ...((request.travelMode === 'DRIVE' || request.travelMode === 'TRANSIT') && request.departureTime
    ? { departureTime: request.departureTime }
    : {}),
});

export const parseGoogleDurationMinutes = (value: unknown): number | undefined => {
  if (typeof value !== 'string') return undefined;
  const match = /^(\d+(?:\.\d+)?)s$/.exec(value);
  if (!match) return undefined;
  const seconds = Number(match[1]);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds / 60) : undefined;
};

const firstValidRoute = (
  payload: unknown,
): { distanceMeters: number; durationMinutes: number } | undefined => {
  if (!isRecord(payload) || !Array.isArray(payload.routes)) return undefined;
  for (const route of payload.routes) {
    if (!isRecord(route)) continue;
    const durationMinutes = parseGoogleDurationMinutes(route.duration);
    const distanceMeters = route.distanceMeters;
    if (durationMinutes !== undefined && typeof distanceMeters === 'number' &&
      Number.isInteger(distanceMeters) && distanceMeters >= 0) return { distanceMeters, durationMinutes };
  }
  return undefined;
};

export const executeGoogleRoute = async (
  request: GoogleRouteRequest,
  apiKey: string,
  dependencies: GoogleRouteExecutionDependencies = {},
): Promise<GoogleRouteExecutionResult> => {
  const fetcher = dependencies.fetcher ?? fetch;
  const requestedAt = dependencies.now?.() ?? new Date();
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    Math.min(dependencies.timeoutMs ?? GOOGLE_ROUTES_UPSTREAM_TIMEOUT_MS, GOOGLE_ROUTES_UPSTREAM_TIMEOUT_MS),
  );
  try {
    const response = await fetcher(GOOGLE_ROUTES_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': GOOGLE_ROUTES_FIELD_MASK,
      },
      body: JSON.stringify(buildGoogleRouteRequestBody(request)),
      signal: controller.signal,
    });
    if (response.status === 429) {
      return { ok: false, code: 'PROVIDER_RATE_LIMITED', message: 'Route estimates are busy. Try again shortly.', status: 429 };
    }
    if (!response.ok) {
      return { ok: false, code: 'PROVIDER_ERROR', message: 'Route estimates are unavailable.', status: 502 };
    }
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return { ok: false, code: 'PROVIDER_ERROR', message: 'Route estimates are unavailable.', status: 502 };
    }
    if (isRecord(payload) && Array.isArray(payload.routes) && payload.routes.length === 0) {
      return { ok: false, code: 'ROUTE_UNAVAILABLE', message: 'No route is available for that journey.', status: 404 };
    }
    const route = firstValidRoute(payload);
    if (!route) {
      return { ok: false, code: 'PROVIDER_ERROR', message: 'Route estimates are unavailable.', status: 502 };
    }
    const departure = request.departureTime ? new Date(request.departureTime) : requestedAt;
    return {
      ok: true,
      route: {
        ...route,
        arrivalTime: new Date(departure.getTime() + route.durationMinutes * 60_000).toISOString(),
        requestedAt: requestedAt.toISOString(),
        travelMode: request.travelMode,
        provider: 'google-routes',
      },
    };
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError';
    return timedOut
      ? { ok: false, code: 'PROVIDER_TIMEOUT', message: 'Route estimates timed out.', status: 504 }
      : { ok: false, code: 'PROVIDER_ERROR', message: 'Route estimates are unavailable.', status: 502 };
  } finally {
    clearTimeout(timeout);
  }
};
