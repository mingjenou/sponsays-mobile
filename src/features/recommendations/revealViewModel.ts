import type { RecommendationResult } from './engine';
import type { PlaceCandidate } from '@/src/types/place';

export interface RecommendationRevealViewModel {
  place: PlaceCandidate;
  reason: string;
}

export const projectRecommendationReveal = (
  recommendation: RecommendationResult,
): RecommendationRevealViewModel => ({
  place: recommendation.place,
  reason: recommendation.reason,
});
