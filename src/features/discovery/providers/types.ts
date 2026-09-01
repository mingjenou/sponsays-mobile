import type { PlaceCandidate } from '@/src/types/place';

export type DiscoveryProviderId = 'mock';

export interface CandidateSearchRequest {
  radiusMeters: number;
  limit: number;
}

export interface CandidateSearchResponse {
  provider: DiscoveryProviderId;
  candidates: PlaceCandidate[];
  fetchedAtIso: string;
  warnings: string[];
}

export interface CandidateProvider {
  readonly id: DiscoveryProviderId;
  search(request: CandidateSearchRequest): Promise<CandidateSearchResponse>;
}
