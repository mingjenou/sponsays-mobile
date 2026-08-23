import type { DiscoveryCandidate } from '@/src/types/place';
import { preferDiscoveryIntentMatches } from '@/src/features/discovery/matching';
import { classifyExperienceFamily, countExperienceFamilies } from '@/src/features/recommendations/experienceFamily';
import { buildExplanation } from './explanations';
import { applyHardFilters } from './filters';
import { diverseEmptySurpriseSample, weightedSample } from './sampling';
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
    : diverseEmptySurpriseSample(scoredCandidates, context.recentRecommendationFamilies, random);

  if (!selected) return undefined;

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
) => {
  if (context.discoveryIntent.normalizedQuery) return undefined;
  const eligible = applyHardFilters(candidates, context);
  return {
    eligibleCandidateCount: eligible.length,
    familyCounts: countExperienceFamilies(eligible),
    chosenFamily: selected?.recommendationFamily,
    candidateChosen: selected?.place.providerId ?? selected?.place.id,
    recentFamilyHistory: context.recentRecommendationFamilies ?? [],
  };
};
