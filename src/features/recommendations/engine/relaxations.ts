import type {
  RecommendationDiagnostics,
  RecommendationRelaxation,
} from './types';

export const buildRelaxationSuggestions = (
  diagnostics: RecommendationDiagnostics,
): RecommendationRelaxation[] => {
  const suggestions: RecommendationRelaxation[] = [];
  const excluded = diagnostics.excludedCandidateCounts;

  if (
    diagnostics.eligibleCandidateCount > 0 &&
    diagnostics.intentMatchedCandidateCount === 0
  ) {
    suggestions.push({
      constraint: 'idea',
      message: 'Try a broader idea or use a place, category or vibe we can match directly.',
    });
  }
  if (excluded.price > 0) {
    suggestions.push({
      constraint: 'budget',
      message: 'Raise the budget by one level or choose Flexible.',
    });
  }
  if (excluded.duration > 0) {
    suggestions.push({
      constraint: 'duration',
      message: 'Allow a little more time for the experience.',
    });
  }
  if (excluded.distance > 0) {
    suggestions.push({
      constraint: 'distance',
      message: 'Expand the distance and I can look a little farther out.',
    });
  }
  if (excluded.closed > 0) {
    suggestions.push({
      constraint: 'availability',
      message: 'Choose another time so I can include places that are closed right now.',
    });
  }
  if (excluded.rejected > 0) {
    suggestions.push({
      constraint: 'rejections',
      message: 'Change the idea or start a fresh decision session.',
    });
  }

  return suggestions.length > 0
    ? suggestions
    : [
        {
          constraint: 'idea',
          message: 'Try a broader idea or relax one filter and I’ll make another call.',
        },
      ];
};
