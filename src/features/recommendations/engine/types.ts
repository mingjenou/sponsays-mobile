import type { DiscoveryCandidate } from '@/src/types/place';
import type {
  DiscoveryIntent,
  DiscoveryPartySize,
  DiscoveryTimeMode,
} from '@/src/features/discovery/types';
import type { ExperienceFamily } from '@/src/features/recommendations/experienceFamily';

export interface RecommendationContext {
  discoveryIntent: DiscoveryIntent;
  interests: string[];
  maximumPriceLevel?: number;
  maximumDistanceKm: number;
  availableMinutes?: number;
  requestedDateTime: string;
  timeMode?: DiscoveryTimeMode;
  nowWindowMinutes?: number;
  partySize: DiscoveryPartySize;
  requireOpenNow?: boolean;
  rejectedPlaceIds: string[];
  recentRecommendationFamilies?: ExperienceFamily[];
}

export interface ScoredCandidate {
  place: DiscoveryCandidate;
  score: number;
  intentMatchScore: number;
  noveltyScore: number;
}

export interface RecommendationResult extends ScoredCandidate {
  reason: string;
  confidenceLabel: 'Strong match' | 'Good hunch' | 'Wild card';
  recommendationFamily: ExperienceFamily;
}
