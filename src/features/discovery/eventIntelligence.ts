import type { EventCandidate } from '@/src/types/place';
import type { DiscoveryContext } from './context';
import { discoverRealEvents } from './eventDiscoveryService';
import { buildDiscoveryProviderRequests } from './providerRequests';
import type { ProviderHealth } from './providerTypes';

export interface EventIntelligenceOptions {
  radiusMeters: number;
  maxCandidates: number;
  availabilityMinutes: number;
  nowWindowMinutes: number;
}

export interface EventIntelligenceResult {
  candidates: EventCandidate[];
  health: ProviderHealth;
  message?: string;
}

export interface EventIntelligenceProvider {
  provider: 'ticketmaster';
  discover(context: DiscoveryContext, options: EventIntelligenceOptions): Promise<EventIntelligenceResult>;
}

export const ticketmasterEventIntelligenceProvider: EventIntelligenceProvider = {
  provider: 'ticketmaster',
  async discover(context, options) {
    const requests = buildDiscoveryProviderRequests({
      context,
      radiusMeters: options.radiusMeters,
      maxCandidates: options.maxCandidates,
      availabilityMinutes: options.availabilityMinutes,
      nowWindowMinutes: options.nowWindowMinutes,
    });
    return discoverRealEvents(requests.events);
  },
};
