import type { RoutePoint } from './routeIntelligence';

export interface EnvironmentalContext {
  /** Forecast instant selected for the requested recommendation time. */
  observedAt: string;
  retrievedAt: string;
  precipitation?: 'none' | 'rain' | 'snow';
  precipitationMillimetres?: number;
  temperatureCelsius?: number;
  severeWeather?: boolean;
  provider: string;
  sourceUrl?: string;
  legalUsageStatus: 'APPROVED' | 'REVIEW_REQUIRED' | 'PROHIBITED' | 'UNKNOWN';
  attribution?: string;
}

export interface EnvironmentalContextProvider {
  status: 'disabled' | 'available';
  getContext(location: RoutePoint, at: string): Promise<EnvironmentalContext | undefined>;
}

/** Missing server evidence fails closed for exposed outdoor candidates in Result Controls. */
export const disabledEnvironmentalContextProvider: EnvironmentalContextProvider = {
  status: 'disabled',
  async getContext() { return undefined; },
};
