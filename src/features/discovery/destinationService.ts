import { supabase } from '@/src/services/supabase/client';
import { withRequestTimeout } from '@/src/services/supabase/service';
import type { DestinationSuggestion, DiscoveryLocationSelection } from './types';
import { isValidGlobalCoordinates } from './destination';
import { isValidIanaTimeZone } from './zonedWhen';

export const MAX_DESTINATION_QUERY_LENGTH = 80;
export const MAX_DESTINATION_SUGGESTIONS = 5;

type DestinationResult =
  | { suggestions: DestinationSuggestion[] }
  | { destination: Extract<DiscoveryLocationSelection, { mode: 'destination' }> };

const validSuggestion = (value: unknown): value is DestinationSuggestion => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<DestinationSuggestion>;
  return typeof item.placeId === 'string' && typeof item.label === 'string' &&
    typeof item.mainText === 'string';
};

export const searchDestinations = async (query: string): Promise<DestinationSuggestion[]> => {
  const clean = query.trim().slice(0, MAX_DESTINATION_QUERY_LENGTH);
  if (clean.length < 2 || !supabase) return [];
  try {
    const { data, error } = await withRequestTimeout(
      supabase.functions.invoke('lookup-destination', { body: { mode: 'suggest', query: clean } }),
      'destination-suggest',
    );
    if (error || !data || typeof data !== 'object') return [];
    const suggestions = (data as Partial<DestinationResult> & { suggestions?: unknown }).suggestions;
    return Array.isArray(suggestions)
      ? suggestions.filter(validSuggestion).slice(0, MAX_DESTINATION_SUGGESTIONS)
      : [];
  } catch { return []; }
};

export const resolveDestination = async (
  placeId: string,
): Promise<Extract<DiscoveryLocationSelection, { mode: 'destination' }> | undefined> => {
  if (!supabase || !placeId || placeId.length > 256) return undefined;
  try {
    const { data, error } = await withRequestTimeout(
      supabase.functions.invoke('lookup-destination', { body: { mode: 'resolve', placeId } }),
      'destination-resolve',
    );
    if (error || !data || typeof data !== 'object') return undefined;
    const destination = (data as { destination?: unknown }).destination;
    if (!destination || typeof destination !== 'object') return undefined;
    const value = destination as Partial<Extract<DiscoveryLocationSelection, { mode: 'destination' }>>;
    if (value.mode !== 'destination' || typeof value.label !== 'string' || !value.label.trim() ||
      typeof value.placeId !== 'string' || !value.placeId.trim() || !isValidIanaTimeZone(value.timeZone) ||
      typeof value.latitude !== 'number' || typeof value.longitude !== 'number' ||
      !isValidGlobalCoordinates(value.latitude, value.longitude)) return undefined;
    return value as Extract<DiscoveryLocationSelection, { mode: 'destination' }>;
  } catch { return undefined; }
};

export const resolveLocationTimeZone = async (
  latitude: number,
  longitude: number,
): Promise<string | undefined> => {
  if (!supabase || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return undefined;
  try {
    const { data, error } = await withRequestTimeout(
      supabase.functions.invoke('lookup-destination', { body: { mode: 'timezone', latitude, longitude } }),
      'location-timezone',
    );
    if (error || !data || typeof data !== 'object') return undefined;
    const timeZone = (data as { timeZone?: unknown }).timeZone;
    return isValidIanaTimeZone(timeZone) ? timeZone : undefined;
  } catch { return undefined; }
};
