import type { RoutePoint } from './routeIntelligence';

export interface EnvironmentalContext {
  observedAt: string;
  precipitation?: 'none' | 'rain' | 'snow';
  temperatureCelsius?: number;
  severeWeather?: boolean;
  provider: string;
}

export interface EnvironmentalContextProvider {
  status: 'disabled' | 'available';
  getContext(location: RoutePoint, at: string): Promise<EnvironmentalContext | undefined>;
}

/** Weather remains a future soft signal; explicit intent and safety rules stay authoritative. */
export const disabledEnvironmentalContextProvider: EnvironmentalContextProvider = {
  status: 'disabled',
  async getContext() { return undefined; },
};
