import type { DiscoveryCandidate } from '@/src/types/place';
import type {
  DiscoveryIntent,
  DiscoveryPartySize,
  DiscoveryTimeMode,
} from '@/src/features/discovery/types';
import type { RecommendationHistoryEntry } from '@/src/features/recommendations/recommendationHistory';
import type { ExperienceFamily } from '@/src/features/recommendations/experienceFamily';
import type { DiscoveryContext } from '@/src/features/discovery/context';
import type { CandidatePresentationContext } from '@/src/features/recommendations/candidatePresentation';
import type { CompletedExperienceHistoryEntry } from '@/src/features/recommendations/completedExperiencePolicy';

export interface RecommendationContext {
  discoveryContext?: DiscoveryContext;
  discoveryIntent: DiscoveryIntent;
  interests: string[];
  maximumPriceLevel?: number;
  /** Bounded provider/search universe; proximity inside it remains a soft ranking input. */
  maximumDistanceKm: number;
  hardMaximumDistanceKm?: number;
  availableMinutes?: number;
  requestedDateTime: string;
  timeZone?: string;
  timeMode?: DiscoveryTimeMode;
  nowWindowMinutes?: number;
  partySize: DiscoveryPartySize;
  requireOpenNow?: boolean;
  rejectedPlaceIds: string[];
  /** Exact venues shown during the current initial + replacement session. */
  recentRecommendations?: RecommendationHistoryEntry[];
  /** Bounded, expiring same-context memory used only for soft diversity. */
  recentContextRecommendations?: RecommendationHistoryEntry[];
  /** Authenticated long-term history: excluded except for one bounded revisit identity. */
  completedExperiences?: readonly CompletedExperienceHistoryEntry[];
  revisitCompletedProviderIdentity?: string;
  evidenceObservedAt?: string;
}

export interface ScoredCandidate {
  place: DiscoveryCandidate;
  score: number;
  intentMatchScore: number;
  noveltyScore: number;
  actionabilityScore?: number;
  localDistinctivenessScore?: number;
  remainingOpenWindowScore?: number;
  temporalSuitabilityScore?: number;
  twentyFourHourReliabilityScore?: number;
  experienceOpportunityScore?: number;
}

export interface RecommendationResult extends ScoredCandidate {
  reason: string;
  confidenceLabel: 'Strong match' | 'Good hunch' | 'Wild card';
  recommendationFamily: ExperienceFamily;
  presentationContext?: CandidatePresentationContext;
}
