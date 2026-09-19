import type { PlaceCandidate } from '../../types/place.ts';
import type {
  DiscoveryBudget,
  DiscoveryPartySize,
  DiscoveryTimeMode,
} from './types.ts';

export type ProviderHealth = 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE' | 'MISCONFIGURED';

export interface ProviderHealthSnapshot {
  readonly providerId: string;
  readonly status: ProviderHealth;
  readonly lastSuccess?: string;
  readonly lastFailure?: string;
  readonly failureCount?: number;
  readonly latencyMs?: number;
}

export interface DiscoveryProviderRequest {
  query: string;
  latitude: number;
  longitude: number;
  radiusMeters?: number;
  requestedDateTime: string;
  timeMode?: DiscoveryTimeMode;
  budget?: DiscoveryBudget;
  partySize?: Exclude<DiscoveryPartySize, 'any'>;
  maxCandidates?: number;
}

export interface DiscoveryProviderResponse {
  candidates: PlaceCandidate[];
  health: ProviderHealth;
  source: 'google_places_text_search';
}

export interface ProviderValidationError {
  code: 'INVALID_REQUEST';
  message: string;
}
