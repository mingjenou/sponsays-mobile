import { supabase } from '@/src/services/supabase/client';
import { withRequestTimeout } from '@/src/services/supabase/service';
import {
  destinationFailure,
  mapDestinationServerError,
  parseDestinationSuggestions,
  parseResolvedDestination,
  type DestinationServiceResult,
  type ResolvedDestination,
} from './destinationContract';
import type { DestinationSuggestion } from './types';
import { isValidIanaTimeZone } from './zonedWhen';

export const MAX_DESTINATION_QUERY_LENGTH = 80;
export const MAX_DESTINATION_SUGGESTIONS = 5;

type DestinationOperation = 'SUGGEST_FAILED' | 'RESOLVE_FAILED';

const readFunctionFailure = async (
  error: unknown,
  fallback: DestinationOperation,
): Promise<DestinationServiceResult<never>> => {
  let serverCode: unknown;
  if (error && typeof error === 'object' && 'context' in error) {
    const context = (error as { context?: unknown }).context;
    try {
      if (context instanceof Response) {
        const body = await context.json() as { error?: { code?: unknown } };
        serverCode = body.error?.code;
      }
    } catch {
      // A malformed upstream error body is intentionally mapped to the safe operation fallback.
    }
  }
  return destinationFailure(mapDestinationServerError(serverCode, fallback));
};

const timedOut = (error: unknown): boolean =>
  error instanceof Error && /timed out/i.test(error.message);

export const searchDestinations = async (
  query: string,
): Promise<DestinationServiceResult<DestinationSuggestion[]>> => {
  const clean = query.trim().slice(0, MAX_DESTINATION_QUERY_LENGTH);
  if (clean.length < 2) return { ok: true, value: [] };
  if (!supabase) return destinationFailure('PROVIDER_NOT_CONFIGURED');
  try {
    const { data, error } = await withRequestTimeout(
      supabase.functions.invoke('lookup-destination', { body: { mode: 'suggest', query: clean } }),
      'destination-suggest',
    );
    if (error) return readFunctionFailure(error, 'SUGGEST_FAILED');
    return parseDestinationSuggestions(data, MAX_DESTINATION_SUGGESTIONS);
  } catch (error) {
    return destinationFailure(timedOut(error) ? 'NETWORK_TIMEOUT' : 'SUGGEST_FAILED');
  }
};

export const resolveDestination = async (
  placeId: string,
): Promise<DestinationServiceResult<ResolvedDestination>> => {
  if (!placeId || placeId.length > 256) return destinationFailure('INVALID_DESTINATION');
  if (!supabase) return destinationFailure('PROVIDER_NOT_CONFIGURED');
  try {
    const { data, error } = await withRequestTimeout(
      supabase.functions.invoke('lookup-destination', { body: { mode: 'resolve', placeId } }),
      'destination-resolve',
    );
    if (error) return readFunctionFailure(error, 'RESOLVE_FAILED');
    return parseResolvedDestination(data);
  } catch (error) {
    return destinationFailure(timedOut(error) ? 'NETWORK_TIMEOUT' : 'RESOLVE_FAILED');
  }
};

export const resolveLocationTimeZone = async (
  latitude: number,
  longitude: number,
): Promise<DestinationServiceResult<string>> => {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return destinationFailure('INVALID_DESTINATION');
  }
  if (!supabase) return destinationFailure('PROVIDER_NOT_CONFIGURED');
  try {
    const { data, error } = await withRequestTimeout(
      supabase.functions.invoke('lookup-destination', { body: { mode: 'timezone', latitude, longitude } }),
      'location-timezone',
    );
    if (error) return readFunctionFailure(error, 'RESOLVE_FAILED');
    const timeZone = (data as { timeZone?: unknown }).timeZone;
    return isValidIanaTimeZone(timeZone)
      ? { ok: true, value: timeZone }
      : destinationFailure('TIMEZONE_UNAVAILABLE');
  } catch (error) {
    return destinationFailure(timedOut(error) ? 'NETWORK_TIMEOUT' : 'TIMEZONE_PROVIDER_ERROR');
  }
};
