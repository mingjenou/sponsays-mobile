import type { EventCandidate } from '@/src/types/place';
import { supabase } from '@/src/services/supabase/client';
import { withRequestTimeout } from '@/src/services/supabase/service';
import type { ProviderHealth } from './providerTypes';
import { toEventSearchRequest, type EventProviderRequest } from './ticketmaster';

export interface LiveEventResult { candidates: EventCandidate[]; health: ProviderHealth; message?: string }

const isEvent = (value: unknown): value is EventCandidate => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<EventCandidate>;
  return item.kind === 'EVENT' && item.provider === 'ticketmaster' &&
    typeof item.providerId === 'string' && typeof item.name === 'string' &&
    typeof item.startsAt === 'string' && Number.isFinite(item.latitude) && Number.isFinite(item.longitude);
};

export const discoverRealEvents = async (request: EventProviderRequest): Promise<LiveEventResult> => {
  if (!supabase) return { candidates: [], health: 'UNAVAILABLE', message: 'Live event discovery is not configured.' };
  try {
    const { data, error } = await withRequestTimeout(
      supabase.functions.invoke('discover-events', { body: toEventSearchRequest(request) }),
      'discover-events',
    );
    if (error || !data || typeof data !== 'object') return { candidates: [], health: 'UNAVAILABLE', message: 'Live event discovery is unavailable right now.' };
    const values = (data as { candidates?: unknown }).candidates;
    if (!Array.isArray(values) || values.length > 20) return { candidates: [], health: 'DEGRADED', message: 'Live event discovery returned an unexpected response.' };
    const candidates = values.filter(isEvent);
    return { candidates, health: (data as { health?: unknown }).health === 'HEALTHY' ? 'HEALTHY' : 'DEGRADED', ...(candidates.length ? {} : { message: 'No scheduled events matched that moment.' }) };
  } catch { return { candidates: [], health: 'UNAVAILABLE', message: 'Live event discovery is unavailable right now.' }; }
};
