import type { DiscoveryCandidate } from '@/src/types/place';
import {
  createEligibilityContextFromDiscovery,
  type EligibilityContext,
} from '@/src/features/recommendations/eligibility';
import { buildResultControlledPool } from '@/src/features/recommendations/resultControls';
import type { RecommendationContext } from './types';

export const createEligibilityContextFromRecommendation = (
  context: RecommendationContext,
  now = new Date(),
): EligibilityContext => {
  const isolatedNow = new Date(now.getTime());
  const timeMode = context.timeMode ?? context.discoveryIntent.filters.timeMode;
  const timeZone = context.timeZone ?? context.discoveryIntent.filters.location.timeZone;
  return context.discoveryContext
    ? createEligibilityContextFromDiscovery(context.discoveryContext, {
        availabilityMinutes: context.availableMinutes,
        maximumDistanceKm: Math.min(
          context.maximumDistanceKm,
          context.hardMaximumDistanceKm ?? context.maximumDistanceKm,
        ),
        maximumPriceLevel: context.maximumPriceLevel,
        rejectedPlaceIds: context.rejectedPlaceIds,
        recentRecommendations: context.recentRecommendations,
        completedExperiences: context.completedExperiences,
        revisitCompletedProviderIdentity: context.revisitCompletedProviderIdentity,
        evidenceObservedAt: context.evidenceObservedAt,
        now: isolatedNow,
      })
    : {
      locationMode: 'CURRENT',
      timeZone,
      requestedDateTime: context.requestedDateTime,
      timeMode,
      availabilityMinutes: context.availableMinutes,
      maximumDistanceKm: Math.min(
        context.maximumDistanceKm,
        context.hardMaximumDistanceKm ?? context.maximumDistanceKm,
      ),
      maximumPriceLevel: context.maximumPriceLevel,
      age: context.discoveryIntent.filters.age,
      query: context.discoveryIntent.normalizedQuery,
      rejectedPlaceIds: context.rejectedPlaceIds,
      recentRecommendations: context.recentRecommendations ?? [],
      completedExperiences: context.completedExperiences ?? [],
      revisitCompletedProviderIdentity: context.revisitCompletedProviderIdentity,
      evidenceObservedAt: context.evidenceObservedAt,
      now: isolatedNow,
    };
};

export const applyHardFilters = (
  candidates: DiscoveryCandidate[],
  context: RecommendationContext,
  decisionInstant: Date = new Date(),
): DiscoveryCandidate[] => {
  const decisionTimestamp = decisionInstant.getTime();
  return buildResultControlledPool(
    candidates,
    createEligibilityContextFromRecommendation(context, new Date(decisionTimestamp)),
  ).eligibleCandidates;
};
