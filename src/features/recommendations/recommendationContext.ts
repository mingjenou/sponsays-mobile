import type { DiscoveryContext } from '@/src/features/discovery/context';
import { createDiscoveryIntent, mapDiscoveryFiltersToConstraints } from '@/src/features/discovery/intent';
import {
  DEFAULT_WHATS_ON_NOW_CONTROLS,
  getEffectiveAvailabilityMinutes,
} from '@/src/features/discovery/whatsOnNow';
import type { RecommendationHistoryEntry } from './recommendationHistory';
import type { RecommendationContext } from './engine/types';
import type { CompletedExperienceHistoryEntry } from './completedExperiencePolicy';

export const createRecommendationContext = ({
  discoveryContext,
  maximumDistanceKm,
  rejectedPlaceIds,
  recentRecommendations,
  recentContextRecommendations,
  evidenceObservedAt,
  completedExperiences,
  revisitCompletedProviderIdentity,
}: {
  discoveryContext: DiscoveryContext;
  maximumDistanceKm: number;
  rejectedPlaceIds: string[];
  recentRecommendations: RecommendationHistoryEntry[];
  recentContextRecommendations?: RecommendationHistoryEntry[];
  evidenceObservedAt?: string;
  completedExperiences?: readonly CompletedExperienceHistoryEntry[];
  revisitCompletedProviderIdentity?: string;
}): RecommendationContext | undefined => {
  const filters = discoveryContext.filters;
  if (!filters) return undefined;
  const constraints = mapDiscoveryFiltersToConstraints(filters);
  const availableMinutes = getEffectiveAvailabilityMinutes(
    discoveryContext.temporalMode,
    constraints.availableMinutes,
  );
  return {
    discoveryContext,
    discoveryIntent: createDiscoveryIntent(discoveryContext.query, filters),
    interests: [],
    ...(constraints.maximumPriceLevel === undefined
      ? {}
      : { maximumPriceLevel: constraints.maximumPriceLevel }),
    maximumDistanceKm,
    ...(availableMinutes ? { availableMinutes } : {}),
    requestedDateTime: discoveryContext.requestedDateTime,
    timeZone: discoveryContext.timeZone,
    partySize: constraints.partySize,
    timeMode: discoveryContext.temporalMode,
    nowWindowMinutes: DEFAULT_WHATS_ON_NOW_CONTROLS.nowWindowMinutes,
    requireOpenNow: discoveryContext.temporalMode === 'NOW',
    rejectedPlaceIds,
    recentRecommendations,
    recentContextRecommendations,
    completedExperiences,
    revisitCompletedProviderIdentity,
    ...(evidenceObservedAt ? { evidenceObservedAt } : {}),
  };
};
