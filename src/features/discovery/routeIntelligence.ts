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

/** Task 4C can replace this without changing the recommendation candidate model. */
export const disabledRouteIntelligenceProvider: RouteIntelligenceProvider = {
  status: 'disabled',
  async getRoute() { return undefined; },
};
