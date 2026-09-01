import type { PlaceCandidate } from '@/src/types/place';
import { ADELAIDE_PLACES } from '@/src/mocks/places';
import type {
  CandidateProvider,
  CandidateSearchRequest,
  CandidateSearchResponse,
} from './types';

export class MockCandidateProvider implements CandidateProvider {
  readonly id = 'mock' as const;

  constructor(private readonly candidates: readonly PlaceCandidate[]) {}

  async search(request: CandidateSearchRequest): Promise<CandidateSearchResponse> {
    const maximumDistanceKm = request.radiusMeters / 1_000;
    const candidates = this.candidates
      .filter(
        (candidate) =>
          Number.isFinite(candidate.distanceKm) && candidate.distanceKm! <= maximumDistanceKm,
      )
      .slice(0, request.limit)
      .map((candidate) => ({ ...candidate, tags: [...candidate.tags] }));

    return {
      provider: this.id,
      candidates,
      fetchedAtIso: new Date().toISOString(),
      warnings: ['Credential-free Adelaide fixture data; not live provider availability.'],
    };
  }
}

export const mockCandidateProvider = new MockCandidateProvider(ADELAIDE_PLACES);
