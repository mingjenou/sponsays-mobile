import type { PlaceCandidate } from '@/src/types/place';
import { matchDiscoveryIntent } from '@/src/features/discovery/matching';
import { BASE_WEIGHTS } from './weights';
import type { RecommendationContext, ScoredCandidate } from './types';

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

export const qualityScore = (place: PlaceCandidate): number => {
  const priorRating = 4;
  const minimumConfidenceReviews = 50;
  const reviewCount = Math.max(0, place.reviewCount ?? 0);
  const observedRating = Math.max(1, Math.min(5, place.rating ?? priorRating));
  const bayesianRating =
    (reviewCount / (reviewCount + minimumConfidenceReviews)) * observedRating +
    (minimumConfidenceReviews / (reviewCount + minimumConfidenceReviews)) * priorRating;
  return clamp01((bayesianRating - 3) / 2);
};

const partyFitScore = (place: PlaceCandidate, context: RecommendationContext): number => {
  const compatibleTags: Record<RecommendationContext['partySize'], readonly string[]> = {
    solo: ['solo'],
    two: ['couple', 'friends'],
    small_group: ['friends', 'family'],
    large_group: ['family', 'friends'],
  };
  return compatibleTags[context.partySize].some((tag) => place.tags.includes(tag)) ? 1 : 0.45;
};

export const scoreCandidate = (
  place: PlaceCandidate,
  context: RecommendationContext,
): ScoredCandidate => {
  const requestedTags = context.interests;
  const matches = requestedTags.filter((tag) => place.tags.includes(tag.toLowerCase())).length;
  const interest = requestedTags.length === 0 ? 0.65 : clamp01(matches / Math.min(requestedTags.length, 3));
  const distance =
    context.maximumDistanceKm <= 0
      ? place.distanceKm === 0
        ? 1
        : 0
      : clamp01(1 - (place.distanceKm ?? context.maximumDistanceKm) / context.maximumDistanceKm);
  const budget =
    context.maximumPriceLevel === undefined
      ? 0.75
      : clamp01(1 - Math.abs(context.maximumPriceLevel - (place.priceLevel ?? 0)) / 4);
  const noveltyScore = place.tags.includes('hidden gems') ? 1 : place.reviewCount && place.reviewCount < 1000 ? 0.8 : 0.55;
  const intentMatchScore = matchDiscoveryIntent(place, context.discoveryIntent);
  const scoreComponents = {
    intent: intentMatchScore,
    interest,
    distance,
    budget,
    quality: qualityScore(place),
    partyFit: partyFitScore(place, context),
    novelty: noveltyScore,
  };

  const score =
    scoreComponents.intent * BASE_WEIGHTS.discoveryIntent +
    scoreComponents.interest * BASE_WEIGHTS.interest +
    scoreComponents.distance * BASE_WEIGHTS.distance +
    scoreComponents.budget * BASE_WEIGHTS.budget +
    scoreComponents.quality * BASE_WEIGHTS.quality +
    scoreComponents.partyFit * BASE_WEIGHTS.partyFit +
    scoreComponents.novelty * BASE_WEIGHTS.novelty;

  return { place, score, scoreComponents, intentMatchScore, noveltyScore };
};
