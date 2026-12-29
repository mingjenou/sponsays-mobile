import type { DestinationSuggestion, DiscoveryLocationSelection } from './types';
import { isValidGlobalCoordinates } from './destination';
import { isValidIanaTimeZone } from './zonedWhen';

export type ResolvedDestination = Extract<DiscoveryLocationSelection, { mode: 'destination' }>;

export type DestinationErrorCode =
  | 'UNAUTHENTICATED'
  | 'SUGGEST_FAILED'
  | 'RESOLVE_FAILED'
  | 'PLACE_DETAILS_FAILED'
  | 'TIMEZONE_UNAVAILABLE'
  | 'TIMEZONE_PROVIDER_ERROR'
  | 'INVALID_DESTINATION'
  | 'NETWORK_TIMEOUT'
  | 'PROVIDER_NOT_CONFIGURED';

export type DestinationServiceResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: DestinationErrorCode; message: string };

const errorMessages: Record<DestinationErrorCode, string> = {
  UNAUTHENTICATED: 'Sign in again to search destinations.',
  SUGGEST_FAILED: "We couldn't search for destinations. Try again.",
  RESOLVE_FAILED: "We couldn't confirm that destination. Try another result.",
  PLACE_DETAILS_FAILED: "We found that suggestion, but couldn't confirm its place details.",
  TIMEZONE_UNAVAILABLE: "We found that destination, but couldn't confirm its local time.",
  TIMEZONE_PROVIDER_ERROR: "We found that destination, but couldn't confirm its local time.",
  INVALID_DESTINATION: 'That destination result was incomplete. Choose another result.',
  NETWORK_TIMEOUT: 'Destination search timed out. Try again.',
  PROVIDER_NOT_CONFIGURED: 'Destination search is not configured yet.',
};

export const destinationFailure = (
  code: DestinationErrorCode,
): DestinationServiceResult<never> => ({ ok: false, code, message: errorMessages[code] });

const validSuggestion = (value: unknown): value is DestinationSuggestion => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<DestinationSuggestion>;
  return typeof item.placeId === 'string' && Boolean(item.placeId.trim()) &&
    typeof item.label === 'string' && Boolean(item.label.trim()) &&
    typeof item.mainText === 'string' && Boolean(item.mainText.trim());
};

const validOptionalText = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized && normalized.length <= 120 ? normalized : undefined;
};

const validOptionalCountryCode = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(normalized) ? normalized : undefined;
};

export const parseDestinationSuggestions = (
  payload: unknown,
  maximum: number,
): DestinationServiceResult<DestinationSuggestion[]> => {
  if (!payload || typeof payload !== 'object' ||
    !Array.isArray((payload as { suggestions?: unknown }).suggestions)) {
    return destinationFailure('SUGGEST_FAILED');
  }
  return {
    ok: true,
    value: (payload as { suggestions: unknown[] }).suggestions
      .filter(validSuggestion)
      .slice(0, maximum)
      .map(({ placeId, label, mainText, secondaryText }) => ({
        placeId, label, mainText, ...(typeof secondaryText === 'string' ? { secondaryText } : {}),
      })),
  };
};

export const parseResolvedDestination = (
  payload: unknown,
): DestinationServiceResult<ResolvedDestination> => {
  if (!payload || typeof payload !== 'object') return destinationFailure('INVALID_DESTINATION');
  const destination = (payload as { destination?: unknown }).destination;
  if (!destination || typeof destination !== 'object') return destinationFailure('INVALID_DESTINATION');
  const value = destination as Record<string, unknown>;
  if (value.mode !== 'destination' || typeof value.label !== 'string' || !value.label.trim() ||
    typeof value.placeId !== 'string' || !value.placeId.trim() || !isValidIanaTimeZone(value.timeZone) ||
    typeof value.latitude !== 'number' || typeof value.longitude !== 'number' ||
    !isValidGlobalCoordinates(value.latitude, value.longitude)) {
    return destinationFailure('INVALID_DESTINATION');
  }
  const localityLabel = validOptionalText(value.localityLabel);
  const regionLabel = validOptionalText(value.regionLabel);
  const countryLabel = validOptionalText(value.countryLabel);
  const countryCode = validOptionalCountryCode(value.countryCode);
  return {
    ok: true,
    value: {
      mode: 'destination',
      label: value.label.trim(),
      placeId: value.placeId.trim(),
      latitude: value.latitude,
      longitude: value.longitude,
      timeZone: value.timeZone,
      ...(localityLabel ? { localityLabel } : {}),
      ...(regionLabel ? { regionLabel } : {}),
      ...(countryLabel ? { countryLabel } : {}),
      ...(countryCode ? { countryCode } : {}),
    },
  };
};

export const mapDestinationServerError = (
  serverCode: unknown,
  fallback: 'SUGGEST_FAILED' | 'RESOLVE_FAILED',
): DestinationErrorCode => {
  if (serverCode === 'UNAUTHORIZED') return 'UNAUTHENTICATED';
  if (serverCode === 'PROVIDER_NOT_CONFIGURED') return 'PROVIDER_NOT_CONFIGURED';
  if (serverCode === 'PROVIDER_TIMEOUT' || serverCode === 'NETWORK_TIMEOUT') return 'NETWORK_TIMEOUT';
  if (serverCode === 'PLACE_DETAILS_FAILED') return 'PLACE_DETAILS_FAILED';
  if (serverCode === 'TIMEZONE_UNAVAILABLE') return 'TIMEZONE_UNAVAILABLE';
  if (serverCode === 'TIMEZONE_PROVIDER_ERROR') return 'TIMEZONE_PROVIDER_ERROR';
  if (serverCode === 'INVALID_DESTINATION' || serverCode === 'INVALID_REQUEST') return 'INVALID_DESTINATION';
  if (serverCode === 'SUGGEST_FAILED') return 'SUGGEST_FAILED';
  if (serverCode === 'RESOLVE_FAILED') return 'RESOLVE_FAILED';
  return fallback;
};
