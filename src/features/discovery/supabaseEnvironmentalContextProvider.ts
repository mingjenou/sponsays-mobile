import type { RoutePoint } from './routeIntelligence';
import type { EnvironmentalContext, EnvironmentalContextProvider } from './environmentalContext';

interface FunctionInvocationResult {
  readonly data: unknown;
  readonly error: unknown;
}

export interface SupabaseEnvironmentalProviderDependencies {
  readonly invoke?: (
    name: 'discover-weather',
    options: { body: Readonly<Record<string, unknown>> },
  ) => Promise<FunctionInvocationResult>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const defaultInvoke: NonNullable<SupabaseEnvironmentalProviderDependencies['invoke']> = async (name, options) => {
  const { supabase } = await import('../../services/supabase/client');
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') };
  return supabase.functions.invoke(name, options);
};

const parseContext = (value: unknown): EnvironmentalContext | undefined => {
  if (!isRecord(value) || typeof value.observedAt !== 'string' || typeof value.retrievedAt !== 'string' ||
    typeof value.provider !== 'string' || value.legalUsageStatus !== 'APPROVED' ||
    !Number.isFinite(Date.parse(value.observedAt)) || !Number.isFinite(Date.parse(value.retrievedAt))) return undefined;
  const precipitation = value.precipitation;
  if (precipitation !== undefined && !['none', 'rain', 'snow'].includes(String(precipitation))) return undefined;
  const precipitationMillimetres = typeof value.precipitationMillimetres === 'number' &&
    Number.isFinite(value.precipitationMillimetres) && value.precipitationMillimetres >= 0
    ? value.precipitationMillimetres
    : undefined;
  const temperatureCelsius = typeof value.temperatureCelsius === 'number' &&
    Number.isFinite(value.temperatureCelsius) ? value.temperatureCelsius : undefined;
  return {
    observedAt: new Date(value.observedAt).toISOString(),
    retrievedAt: new Date(value.retrievedAt).toISOString(),
    ...(precipitation ? { precipitation: precipitation as EnvironmentalContext['precipitation'] } : {}),
    ...(precipitationMillimetres !== undefined ? { precipitationMillimetres } : {}),
    ...(temperatureCelsius !== undefined ? { temperatureCelsius } : {}),
    ...(typeof value.severeWeather === 'boolean' ? { severeWeather: value.severeWeather } : {}),
    provider: value.provider.slice(0, 80),
    ...(typeof value.sourceUrl === 'string' ? { sourceUrl: value.sourceUrl.slice(0, 2_048) } : {}),
    legalUsageStatus: 'APPROVED',
    ...(typeof value.attribution === 'string' ? { attribution: value.attribution.slice(0, 200) } : {}),
  };
};

export class SupabaseEnvironmentalContextProvider implements EnvironmentalContextProvider {
  readonly status = 'available' as const;
  private readonly invoke: NonNullable<SupabaseEnvironmentalProviderDependencies['invoke']>;

  constructor(dependencies: SupabaseEnvironmentalProviderDependencies = {}) {
    this.invoke = dependencies.invoke ?? defaultInvoke;
  }

  async getContext(location: RoutePoint, at: string): Promise<EnvironmentalContext | undefined> {
    if (!Number.isFinite(location.latitude) || !Number.isFinite(location.longitude) ||
      !Number.isFinite(Date.parse(at))) return undefined;
    try {
      const result = await this.invoke('discover-weather', {
        body: { latitude: location.latitude, longitude: location.longitude, at },
      });
      if (result.error || !isRecord(result.data)) return undefined;
      return parseContext(result.data.context);
    } catch {
      return undefined;
    }
  }
}

export const supabaseEnvironmentalContextProvider = new SupabaseEnvironmentalContextProvider();
