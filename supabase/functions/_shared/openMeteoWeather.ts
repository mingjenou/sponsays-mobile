export const OPEN_METEO_CUSTOMER_HOST = 'customer-api.open-meteo.com';
export const OPEN_METEO_TIMEOUT_MS = 6_000;
export const MAX_WEATHER_LOOKAHEAD_DAYS = 16;

export interface WeatherRequest {
  readonly latitude: number;
  readonly longitude: number;
  readonly at: string;
}

export interface WeatherContextResponse {
  readonly observedAt: string;
  readonly retrievedAt: string;
  readonly precipitation: 'none' | 'rain' | 'snow';
  readonly precipitationMillimetres: number;
  readonly temperatureCelsius?: number;
  readonly severeWeather: boolean;
  readonly provider: 'open-meteo-customer';
  readonly sourceUrl: 'https://open-meteo.com/';
  readonly legalUsageStatus: 'APPROVED';
  readonly attribution: 'Weather data by Open-Meteo.com';
}

export type WeatherRequestValidation =
  | { readonly ok: true; readonly value: WeatherRequest }
  | { readonly ok: false; readonly message: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const validateWeatherRequest = (value: unknown, now = new Date()): WeatherRequestValidation => {
  if (!isRecord(value) || Object.keys(value).some((key) => !['latitude', 'longitude', 'at'].includes(key)) ||
    typeof value.latitude !== 'number' || !Number.isFinite(value.latitude) || value.latitude < -90 || value.latitude > 90 ||
    typeof value.longitude !== 'number' || !Number.isFinite(value.longitude) || value.longitude < -180 || value.longitude > 180 ||
    typeof value.at !== 'string' || !Number.isFinite(Date.parse(value.at))) {
    return { ok: false, message: 'The weather request is invalid.' };
  }
  const nowMs = now.getTime();
  const requestedMs = Date.parse(value.at);
  if (!Number.isFinite(nowMs) || requestedMs < nowMs - 3 * 60 * 60_000 ||
    requestedMs > nowMs + MAX_WEATHER_LOOKAHEAD_DAYS * 86_400_000) {
    return { ok: false, message: 'The requested weather time is outside the supported forecast window.' };
  }
  return {
    ok: true,
    value: {
      latitude: value.latitude,
      longitude: value.longitude,
      at: new Date(requestedMs).toISOString(),
    },
  };
};

export const createOpenMeteoUrl = (request: WeatherRequest, apiKey: string): URL => {
  const requested = new Date(request.at);
  const date = requested.toISOString().slice(0, 10);
  const url = new URL(`https://${OPEN_METEO_CUSTOMER_HOST}/v1/forecast`);
  url.searchParams.set('latitude', String(request.latitude));
  url.searchParams.set('longitude', String(request.longitude));
  url.searchParams.set('hourly', 'temperature_2m,precipitation,rain,showers,snowfall,weather_code');
  url.searchParams.set('timezone', 'UTC');
  url.searchParams.set('start_date', date);
  url.searchParams.set('end_date', date);
  url.searchParams.set('apikey', apiKey);
  return url;
};

const numericArray = (value: unknown): readonly number[] | undefined =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'number' && Number.isFinite(entry))
    ? value as number[]
    : undefined;

const stringArray = (value: unknown): readonly string[] | undefined =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string')
    ? value as string[]
    : undefined;

const severeWeatherCode = (code: number): boolean =>
  code === 65 || code === 67 || code === 75 || code === 77 || code >= 82;

export const parseOpenMeteoWeather = (
  payload: unknown,
  request: WeatherRequest,
  retrievedAt: string,
): WeatherContextResponse | undefined => {
  if (!isRecord(payload) || !isRecord(payload.hourly)) return undefined;
  const times = stringArray(payload.hourly.time);
  const temperatures = numericArray(payload.hourly.temperature_2m);
  const precipitation = numericArray(payload.hourly.precipitation);
  const rain = numericArray(payload.hourly.rain);
  const showers = numericArray(payload.hourly.showers);
  const snowfall = numericArray(payload.hourly.snowfall);
  const codes = numericArray(payload.hourly.weather_code);
  if (!times || !precipitation || !rain || !showers || !snowfall || !codes ||
    ![precipitation, rain, showers, snowfall, codes].every((entries) => entries.length === times.length)) {
    return undefined;
  }
  const requested = Date.parse(request.at);
  const index = times.reduce((best, value, candidateIndex) => {
    const timestamp = Date.parse(value.endsWith('Z') ? value : `${value}Z`);
    if (!Number.isFinite(timestamp)) return best;
    if (best < 0) return candidateIndex;
    const bestTimestamp = Date.parse(times[best]!.endsWith('Z') ? times[best]! : `${times[best]}Z`);
    return Math.abs(timestamp - requested) < Math.abs(bestTimestamp - requested) ? candidateIndex : best;
  }, -1);
  if (index < 0) return undefined;
  const selectedAt = new Date(times[index]!.endsWith('Z') ? times[index]! : `${times[index]}Z`);
  if (Math.abs(selectedAt.getTime() - requested) > 90 * 60_000) return undefined;
  const rainAmount = rain[index]! + showers[index]!;
  const snowAmount = snowfall[index]!;
  const precipitationAmount = precipitation[index]!;
  return {
    observedAt: selectedAt.toISOString(),
    retrievedAt,
    precipitation: snowAmount > 0 ? 'snow' : rainAmount > 0 || precipitationAmount > 0 ? 'rain' : 'none',
    precipitationMillimetres: Math.max(0, precipitationAmount),
    ...(temperatures?.[index] !== undefined ? { temperatureCelsius: temperatures[index] } : {}),
    severeWeather: severeWeatherCode(codes[index]!),
    provider: 'open-meteo-customer',
    sourceUrl: 'https://open-meteo.com/',
    legalUsageStatus: 'APPROVED',
    attribution: 'Weather data by Open-Meteo.com',
  };
};

export const fetchOpenMeteoWeather = async (
  request: WeatherRequest,
  apiKey: string,
  fetcher: typeof fetch = fetch,
  now: () => Date = () => new Date(),
): Promise<WeatherContextResponse | undefined> => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OPEN_METEO_TIMEOUT_MS);
  try {
    const response = await fetcher(createOpenMeteoUrl(request, apiKey), {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) return undefined;
    const payload: unknown = await response.json();
    return parseOpenMeteoWeather(payload, request, now().toISOString());
  } catch {
    return undefined;
  } finally {
    clearTimeout(timeout);
  }
};
