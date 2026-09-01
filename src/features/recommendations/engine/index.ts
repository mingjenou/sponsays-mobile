import type { PlaceCandidate } from '@/src/types/place';
import { MAX_REPLACEMENTS_PER_SESSION } from '@/src/constants/recommendations';
import { preferDiscoveryIntentMatches } from '@/src/features/discovery/matching';
import { buildExplanation } from './explanations';
import { evaluateCandidateEligibility } from './filters';
import { buildRelaxationSuggestions } from './relaxations';
import { weightedSample } from './sampling';
import { scoreCandidate } from './scoring';
import type {
  RecommendationContext,
  RecommendationDecision,
  RecommendationDiagnostics,
  RecommendationResult,
} from './types';

export type {
  CandidateExclusionReason,
  RecommendationContext,
  RecommendationDecision,
  RecommendationDiagnostics,
  RecommendationRelaxation,
  RecommendationResult,
  RecommendationScoreComponents,
} from './types';

export const CURRENT_RECOMMENDATION_BEHAVIOUR = 'spontaneous' as const;
export const RECOMMENDATION_ENGINE_VERSION = 'rules-v2' as const;

export const normalizeLegacySpontaneityMode = (
  _legacyValue?: string | null,
): typeof CURRENT_RECOMMENDATION_BEHAVIOUR => CURRENT_RECOMMENDATION_BEHAVIOUR;

export const canRequestReplacement = (replacementCount: number): boolean =>
  replacementCount < MAX_REPLACEMENTS_PER_SESSION;

export const makeRecommendationDecision = (
  candidates: PlaceCandidate[],
  context: RecommendationContext,
  random: () => number = Math.random,
): RecommendationDecision => {
  const eligibility = evaluateCandidateEligibility(candidates, context);
  const discoveryPool = preferDiscoveryIntentMatches(
    eligibility.eligible,
    context.discoveryIntent,
  );
  const diagnostics: RecommendationDiagnostics = {
    engineVersion: RECOMMENDATION_ENGINE_VERSION,
    totalCandidateCount: candidates.length,
    eligibleCandidateCount: eligibility.eligible.length,
    intentMatchedCandidateCount: context.discoveryIntent.normalizedQuery
      ? discoveryPool.length
      : eligibility.eligible.length,
    excludedCandidateCounts: eligibility.excludedCandidateCounts,
  };
  const selected = weightedSample(
    discoveryPool.map((place) => scoreCandidate(place, context)),
    random,
  );

  if (!selected) {
    return {
      kind: 'no_result',
      diagnostics,
      suggestions: buildRelaxationSuggestions(diagnostics),
    };
  }

  return {
    kind: 'recommendation',
    diagnostics,
    recommendation: {
      ...selected,
      reason: buildExplanation(selected),
      confidenceLabel: 'Good hunch',
    },
  };
};

export const makeRecommendation = (
  candidates: PlaceCandidate[],
  context: RecommendationContext,
  random: () => number = Math.random,
): RecommendationResult | undefined => {
  const decision = makeRecommendationDecision(candidates, context, random);
  return decision.kind === 'recommendation' ? decision.recommendation : undefined;
};
