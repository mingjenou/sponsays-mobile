import { MAX_REPLACEMENTS_PER_SESSION } from '@/src/constants/recommendations';

export interface ReplacementTransitionState {
  rejectedPlaceIds: readonly string[];
  replacementCount: number;
  inFlightRecommendationId: string | null;
}

export type ReplacementTransition =
  | {
      kind: 'ignored';
      state: ReplacementTransitionState;
    }
  | {
      kind: 'limit';
      state: ReplacementTransitionState;
    }
  | {
      kind: 'replace';
      nextRankPosition: number;
      state: ReplacementTransitionState;
    };

export const beginReplacementTransition = (
  state: ReplacementTransitionState,
  visiblePlaceId: string,
): ReplacementTransition => {
  if (
    state.inFlightRecommendationId === visiblePlaceId ||
    state.rejectedPlaceIds.includes(visiblePlaceId)
  ) {
    return { kind: 'ignored', state };
  }

  const rejectedPlaceIds = [...state.rejectedPlaceIds, visiblePlaceId];
  if (state.replacementCount >= MAX_REPLACEMENTS_PER_SESSION) {
    return {
      kind: 'limit',
      state: {
        rejectedPlaceIds,
        replacementCount: MAX_REPLACEMENTS_PER_SESSION,
        inFlightRecommendationId: visiblePlaceId,
      },
    };
  }

  const replacementCount = Math.min(
    state.replacementCount + 1,
    MAX_REPLACEMENTS_PER_SESSION,
  );
  return {
    kind: 'replace',
    nextRankPosition: replacementCount + 1,
    state: {
      rejectedPlaceIds,
      replacementCount,
      inFlightRecommendationId: visiblePlaceId,
    },
  };
};
