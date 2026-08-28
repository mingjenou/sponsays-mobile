import type { DiscoveryCandidate } from '@/src/types/place';
import { discoverNearbyPlaces } from './aroundMeService';
import type { DiscoveryContext } from './context';
import { discoverRealPlaces } from './discoveryService';
import { buildDiscoveryProviderRequests } from './providerRequests';
import type { ProviderHealth } from './providerTypes';
import type { NearbyDiscoveryProfile } from './nearbyPlaces';

export type StructuredMapDiscoveryStrategy = 'broad_nearby' | 'text_search';
export type SemanticGroundingStatus = 'disabled' | 'unavailable' | 'available';

export interface MapIntelligenceResult {
  candidates: DiscoveryCandidate[];
  health: ProviderHealth;
  semanticGrounding: SemanticGroundingStatus;
  message?: string;
}

export interface MapIntelligenceRequestOptions {
  strategy: StructuredMapDiscoveryStrategy;
  radiusMeters: number;
  maxCandidates: number;
  availabilityMinutes: number;
  nowWindowMinutes: number;
  nearbyProfile?: NearbyDiscoveryProfile;
}

export interface SemanticMapIntelligenceAdapter {
  status: SemanticGroundingStatus;
  discover(context: DiscoveryContext): Promise<MapIntelligenceResult>;
}

export interface MapIntelligenceProvider {
  provider: 'google_maps';
  semantic: SemanticMapIntelligenceAdapter;
  discoverStructured(
    context: DiscoveryContext,
    options: MapIntelligenceRequestOptions,
  ): Promise<MapIntelligenceResult>;
}

export const disabledMapsGroundingAdapter: SemanticMapIntelligenceAdapter = {
  status: 'disabled',
  async discover() {
    return {
      candidates: [],
      health: 'UNAVAILABLE',
      semanticGrounding: 'disabled',
      message: 'Semantic Maps grounding is disabled.',
    };
  },
};

export const googleMapsIntelligenceProvider: MapIntelligenceProvider = {
  provider: 'google_maps',
  semantic: disabledMapsGroundingAdapter,
  async discoverStructured(context, options) {
    const requests = buildDiscoveryProviderRequests({
      context,
      radiusMeters: options.radiusMeters,
      maxCandidates: options.maxCandidates,
      availabilityMinutes: options.availabilityMinutes,
      nowWindowMinutes: options.nowWindowMinutes,
      nearbyProfile: options.nearbyProfile,
    });
    const result = options.strategy === 'broad_nearby'
      ? await discoverNearbyPlaces(requests.nearby)
      : await discoverRealPlaces(requests.places);
    return {
      ...result,
      semanticGrounding: disabledMapsGroundingAdapter.status,
    };
  },
};
