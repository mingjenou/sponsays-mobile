import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import { preferDiscoveryIntentMatches } from '@/src/features/discovery/matching';
import { classifyDistanceBand } from '@/src/features/recommendations/distanceStrategy';
import { classifyExperienceFamily, countExperienceFamilies } from '@/src/features/recommendations/experienceFamily';
import { countDistanceBands } from '@/src/features/recommendations/recommendationHistory';
import { classifyExperienceType } from '@/src/features/recommendations/experienceQuality';
import { isTwentyFourHourPlace } from '@/src/features/discovery/placeAvailability';
import { buildExplanation } from './explanations';
import { applyHardFilters, createEligibilityContextFromRecommendation } from './filters';
import { validateFinalRecommendation } from '@/src/features/recommendations/eligibility';
import {
  diverseEmptySurpriseSample,
  getEmptySurpriseSamplingDistribution,
  weightedSample,
} from './sampling';
import { scoreCandidate } from './scoring';
import type { RecommendationContext, RecommendationResult } from './types';

export type { RecommendationContext, RecommendationResult } from './types';

export const CURRENT_RECOMMENDATION_BEHAVIOUR = 'spontaneous' as const;

export const normalizeLegacySpontaneityMode = (
  _legacyValue?: string | null,
): typeof CURRENT_RECOMMENDATION_BEHAVIOUR => CURRENT_RECOMMENDATION_BEHAVIOUR;

export const makeRecommendation = (
  candidates: DiscoveryCandidate[],
  context: RecommendationContext,
  random: () => number = Math.random,
): RecommendationResult | undefined => {
  const eligible = applyHardFilters(candidates, context);
  const discoveryPool = preferDiscoveryIntentMatches(eligible, context.discoveryIntent);
  const scoredCandidates = discoveryPool.map((place) => scoreCandidate(place, context, random));
  const selected = context.discoveryIntent.normalizedQuery
    ? weightedSample(scoredCandidates, random)
    : diverseEmptySurpriseSample(scoredCandidates, context.recentRecommendations, random);

  if (!selected) return undefined;
  if (!validateFinalRecommendation(
    selected.place,
    createEligibilityContextFromRecommendation(context),
  ).eligible) return undefined;

  return {
    ...selected,
    reason: buildExplanation(selected),
    confidenceLabel: 'Good hunch',
    recommendationFamily: classifyExperienceFamily(selected.place),
  };
};

export const getEmptySurpriseDiagnostics = (
  candidates: DiscoveryCandidate[],
  context: RecommendationContext,
  selected?: RecommendationResult,
  replacementIndex = 0,
  rawCandidateCount = candidates.length,
) => {
  if (context.discoveryIntent.normalizedQuery) return undefined;
  const eligible = applyHardFilters(candidates, context);
  const recentRecommendations = context.recentRecommendations ?? [];
  const raw24HourCandidateCount = context.timeZone
    ? candidates.filter((candidate) => !isEventCandidate(candidate) &&
        isTwentyFourHourPlace(candidate, context.requestedDateTime, context.timeZone!)).length
    : 0;
  const eligible24HourCandidateCount = context.timeZone
    ? eligible.filter((candidate) => !isEventCandidate(candidate) &&
        isTwentyFourHourPlace(candidate, context.requestedDateTime, context.timeZone!)).length
    : 0;
  const selected24HourCandidateCount = selected && context.timeZone && !isEventCandidate(selected.place) &&
    isTwentyFourHourPlace(selected.place, context.requestedDateTime, context.timeZone) ? 1 : 0;
  const diagnosticScores = eligible.map((candidate) => scoreCandidate(candidate, context, () => 0.5));
  const distribution = getEmptySurpriseSamplingDistribution(diagnosticScores, recentRecommendations);
  const weighted24HourEntries = context.timeZone
    ? distribution.filter(({ candidate }) => !isEventCandidate(candidate.place) &&
        isTwentyFourHourPlace(candidate.place, context.requestedDateTime, context.timeZone!))
    : [];
  return {
    rawCandidateCount,
    eligibleCandidateCount: eligible.length,
    familyCounts: countExperienceFamilies(eligible),
    distanceBandCounts: countDistanceBands(eligible),
    eventCount: eligible.filter(isEventCandidate).length,
    limitedTimeCount: eligible.filter((candidate) =>
      isEventCandidate(candidate) && candidate.opportunityScarcity > 0).length,
    raw24HourCandidateCount,
    eligible24HourCandidateCount,
    ranked24HourCount: diagnosticScores.filter(({ place }) => context.timeZone &&
      !isEventCandidate(place) &&
      isTwentyFourHourPlace(place, context.requestedDateTime, context.timeZone)).length,
    weighted24HourCount: weighted24HourEntries.length,
    sampleWeight24Hour: weighted24HourEntries.reduce((sum, entry) => sum + entry.probability, 0),
    selected24HourCandidateCount,
    samplingCandidateCount: distribution.length,
    maximumCandidateProbability: distribution.length
      ? Math.max(...distribution.map((entry) => entry.probability))
      : 0,
    recentFamilies: recentRecommendations.map((entry) => entry.family),
    recentDistanceBands: recentRecommendations.map((entry) => entry.distanceBand),
    recentExperienceTypes: recentRecommendations.map((entry) => entry.experienceType),
    chosenFamily: selected?.recommendationFamily,
    chosenDistanceBand: selected ? classifyDistanceBand(selected.place.distanceKm) : undefined,
    chosenExperienceType: selected ? classifyExperienceType(selected.place) : undefined,
    actionabilityScore: selected?.actionabilityScore,
    localDistinctivenessScore: selected?.localDistinctivenessScore,
    remainingOpenWindowScore: selected?.remainingOpenWindowScore,
    temporalSuitabilityScore: selected?.temporalSuitabilityScore,
    twentyFourHourReliabilityScore: selected?.twentyFourHourReliabilityScore,
    selectedProviderId: selected?.place.providerId ?? selected?.place.id,
    recentProviderIds: recentRecommendations.map((entry) => entry.providerId),
    recommendation_family: selected?.recommendationFamily,
    distance_band: selected ? classifyDistanceBand(selected.place.distanceKm) : undefined,
    candidate_kind: selected
      ? isEventCandidate(selected.place) ? 'EVENT' : selected.place.kind ?? 'PLACE'
      : undefined,
    opportunity_scarcity: selected && isEventCandidate(selected.place)
      ? selected.place.opportunityScarcity
      : 0,
    replacement_index: replacementIndex,
  };
};
