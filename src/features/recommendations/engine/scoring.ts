import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import { matchDiscoveryIntent } from '@/src/features/discovery/matching';
import { getDistanceScoreWeight } from '@/src/features/recommendations/distanceStrategy';
import { getPlaceRemainingOpenMinutes } from '@/src/features/discovery/placeAvailability';
import {
  getExperienceActionabilityScore,
  getLocalDistinctivenessScore,
} from '@/src/features/recommendations/experienceQuality';
import { getExperienceOpportunityScore } from '@/src/features/recommendations/decisionPolicy';
import { getTemporalSuitability } from '@/src/features/recommendations/temporalSuitability';
import { BASE_WEIGHTS, SPONTANEOUS_CONFIG } from './weights';
import type { RecommendationContext, ScoredCandidate } from './types';

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

const qualityScore = (place: DiscoveryCandidate): number => {
  if (isEventCandidate(place)) return 0.62;
  const rating = clamp01(((place.rating ?? 3.5) - 3) / 2);
  const reviewConfidence = clamp01(Math.log10((place.userRatingCount ?? place.reviewCount ?? 1) + 1) / 4);
  return rating * 0.75 + reviewConfidence * 0.25;
};

export const scoreCandidate = (
  place: DiscoveryCandidate,
  context: RecommendationContext,
  random: () => number = Math.random,
): ScoredCandidate => {
  const requestedTags = context.interests;
  const matches = requestedTags.filter((tag) => place.tags.includes(tag.toLowerCase())).length;
  const interest = requestedTags.length === 0 ? 0.65 : clamp01(matches / Math.min(requestedTags.length, 3));
  const distance = place.distanceKm === undefined
    ? 0.45
    : clamp01(1 - place.distanceKm / context.maximumDistanceKm);
  const distanceWeight = getDistanceScoreWeight(context.discoveryIntent.normalizedQuery);
  const budget =
    context.maximumPriceLevel === undefined
      ? 0.75
      : place.priceLevel === undefined
        ? 0.6
        : clamp01(1 - Math.abs(context.maximumPriceLevel - place.priceLevel) / 4);
  const reviewCount = isEventCandidate(place) ? undefined : place.userRatingCount ?? place.reviewCount;
  const noveltyScore = place.tags.includes('hidden gems') ? 1 : isEventCandidate(place) ? 0.8 : reviewCount && reviewCount < 1000 ? 0.8 : 0.55;
  const behaviour = interest * 0.75 + 0.2;
  const controlledSpontaneity = random();
  const intentMatchScore = matchDiscoveryIntent(place, context.discoveryIntent);
  const emptySurprise = !context.discoveryIntent.normalizedQuery;
  const actionabilityScore = getExperienceActionabilityScore(place);
  const localDistinctivenessScore = getLocalDistinctivenessScore(place);
  const experienceOpportunityScore = getExperienceOpportunityScore(place);
  const remainingOpenMinutes = !isEventCandidate(place) && context.timeMode === 'NOW' && context.timeZone
    ? getPlaceRemainingOpenMinutes(place, context.requestedDateTime, context.timeZone)
    : undefined;
  const remainingOpenWindowScore = remainingOpenMinutes === Number.POSITIVE_INFINITY
    ? 1
    : remainingOpenMinutes === undefined
      ? 0.55
      : clamp01(remainingOpenMinutes / SPONTANEOUS_CONFIG.remainingOpenWindowTargetMinutes);
  const temporalSuitability = emptySurprise && context.timeZone
    ? getTemporalSuitability(place, context.requestedDateTime, context.timeZone)
    : undefined;

  const score =
    intentMatchScore * BASE_WEIGHTS.discoveryIntent +
    interest * BASE_WEIGHTS.interest +
    distance * distanceWeight +
    budget * BASE_WEIGHTS.budget +
    qualityScore(place) * BASE_WEIGHTS.quality +
    behaviour * BASE_WEIGHTS.behaviour +
    clamp01(noveltyScore * SPONTANEOUS_CONFIG.noveltyMultiplier) * BASE_WEIGHTS.novelty +
    controlledSpontaneity * BASE_WEIGHTS.spontaneity +
    (isEventCandidate(place)
      ? place.opportunityScarcity * (
          BASE_WEIGHTS.opportunityScarcity +
          (context.discoveryIntent.normalizedQuery ? 0 : SPONTANEOUS_CONFIG.eventScarcityBoost)
        )
      : 0);

  const emptySurpriseQualityScore = emptySurprise
    ? actionabilityScore * BASE_WEIGHTS.actionability +
      localDistinctivenessScore * BASE_WEIGHTS.localDistinctiveness +
      experienceOpportunityScore * BASE_WEIGHTS.experienceOpportunity +
      (context.timeMode === 'NOW' ? remainingOpenWindowScore * BASE_WEIGHTS.remainingOpenWindow : 0) +
      (temporalSuitability?.score ?? 0) * BASE_WEIGHTS.temporalSuitability +
      (temporalSuitability?.twentyFourHourReliability ?? 0) * (
        BASE_WEIGHTS.twentyFourHourReliability + SPONTANEOUS_CONFIG.overnight24HourBonus
      )
    : 0;

  return {
    place,
    score: score + emptySurpriseQualityScore,
    intentMatchScore,
    noveltyScore,
    actionabilityScore,
    localDistinctivenessScore,
    remainingOpenWindowScore,
    temporalSuitabilityScore: temporalSuitability?.score,
    twentyFourHourReliabilityScore: temporalSuitability?.twentyFourHourReliability,
    experienceOpportunityScore,
  };
};
