import type { PlaceCandidate } from '@/src/types/place';
import type { DiscoveryIntent, DiscoveryPartySize } from '@/src/features/discovery/types';

export interface RecommendationContext {
  discoveryIntent: DiscoveryIntent;
  interests: string[];
  maximumPriceLevel?: number;
  maximumDistanceKm: number;
  availableMinutes: number;
  partySize: DiscoveryPartySize;
  rejectedPlaceIds: string[];
}

export interface ScoredCandidate {
  place: PlaceCandidate;
  score: number;
  scoreComponents: RecommendationScoreComponents;
  intentMatchScore: number;
  noveltyScore: number;
}

export interface RecommendationScoreComponents {
  intent: number;
  interest: number;
  distance: number;
  budget: number;
  quality: number;
  partyFit: number;
  novelty: number;
}

export interface RecommendationResult extends ScoredCandidate {
  reason: string;
  confidenceLabel: 'Strong match' | 'Good hunch' | 'Wild card';
}

export type CandidateExclusionReason =
  | 'closed'
  | 'distance'
  | 'duration'
  | 'intent_exclusion'
  | 'invalid_coordinates'
  | 'price'
  | 'rejected';

export interface RecommendationDiagnostics {
  engineVersion: string;
  totalCandidateCount: number;
  eligibleCandidateCount: number;
  intentMatchedCandidateCount: number;
  excludedCandidateCounts: Record<CandidateExclusionReason, number>;
}

export interface RecommendationRelaxation {
  constraint: 'availability' | 'budget' | 'distance' | 'duration' | 'idea' | 'rejections';
  message: string;
}

export type RecommendationDecision =
  | {
      kind: 'recommendation';
      recommendation: RecommendationResult;
      diagnostics: RecommendationDiagnostics;
    }
  | {
      kind: 'no_result';
      suggestions: RecommendationRelaxation[];
      diagnostics: RecommendationDiagnostics;
    };
