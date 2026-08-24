export type RouteTravelMode = 'DRIVE' | 'WALK' | 'BICYCLE' | 'TRANSIT';

export interface RoutePoint {
  latitude: number;
  longitude: number;
}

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
  travelMode: RouteTravelMode;
  provider: string;
}

export interface RouteIntelligenceProvider {
  status: 'disabled' | 'available';
  getRoute(request: RouteIntelligenceRequest): Promise<RouteIntelligenceResult | undefined>;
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

/**
 * No route provider is active in 4C.1, so this deliberately avoids inventing
 * travel minutes. It only rejects distances that are clearly incompatible
 * with the selected search radius or a one-hour availability window.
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

/** Task 4C can replace this without changing the recommendation candidate model. */
export const disabledRouteIntelligenceProvider: RouteIntelligenceProvider = {
  status: 'disabled',
  async getRoute() { return undefined; },
};
