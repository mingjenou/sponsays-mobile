import { classifyDistanceBand, DISTANCE_BANDS, type DistanceBand } from './distanceStrategy';
import { classifyExperienceFamily, type ExperienceFamily } from './experienceFamily';
import { isEventCandidate, type DiscoveryCandidate, type DiscoveryCandidateKind } from '@/src/types/place';
import { classifyExperienceType, type ExperienceType } from './experienceQuality';

export interface RecommendationHistoryEntry {
  providerId: string;
  candidateKind: DiscoveryCandidateKind;
  family: ExperienceFamily;
  experienceType: ExperienceType;
  distanceBand: DistanceBand;
  provider: string;
  source: string;
}

export const createRecommendationHistoryEntry = (
  candidate: DiscoveryCandidate,
): RecommendationHistoryEntry => ({
  providerId: candidate.providerId ?? candidate.id,
  candidateKind: isEventCandidate(candidate) ? 'EVENT' : candidate.kind ?? 'PLACE',
  family: classifyExperienceFamily(candidate),
  experienceType: classifyExperienceType(candidate),
  distanceBand: classifyDistanceBand(candidate.distanceKm),
  provider: candidate.provider,
  source: candidate.source,
});

export const countDistanceBands = (
  candidates: readonly DiscoveryCandidate[],
): Record<DistanceBand, number> => {
  const counts = Object.fromEntries(DISTANCE_BANDS.map((band) => [band, 0])) as Record<DistanceBand, number>;
  candidates.forEach((candidate) => { counts[classifyDistanceBand(candidate.distanceKm)] += 1; });
  return counts;
};
