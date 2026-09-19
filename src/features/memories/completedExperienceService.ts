import type { DataServiceResult } from '@/src/services/supabase/service';
import {
  dataFailure,
  dataSuccess,
  getAuthenticatedContext,
  noAuthenticatedUser,
  withRequestTimeout,
} from '@/src/services/supabase/service';
import type { CompletedExperienceHistoryEntry } from '@/src/features/recommendations/completedExperiencePolicy';

interface CompletedExperienceRow {
  readonly external_place_id: string;
  readonly provider: string;
  readonly candidate_kind: 'PLACE' | 'EVENT' | 'ACTIVITY';
  readonly updated_at: string;
}

/** RLS-scoped history read. Failure disables personalization, not discovery. */
export const getMyCompletedExperienceHistory = async (): Promise<
  DataServiceResult<CompletedExperienceHistoryEntry[]>
> => {
  const context = await getAuthenticatedContext();
  if (!context) return noAuthenticatedUser();
  try {
    const { data, error } = await withRequestTimeout(
      context.client.from('planned_experiences')
        .select('external_place_id, provider, candidate_kind, updated_at')
        .eq('user_id', context.user.id)
        .eq('status', 'completed')
        .order('updated_at', { ascending: false })
        .limit(200),
      'get-completed-experience-history',
    );
    if (error) {
      return dataFailure(
        'get-completed-experience-history',
        error,
        "We couldn't load completed experiences right now.",
      );
    }
    return dataSuccess(((data ?? []) as CompletedExperienceRow[]).map((row) => ({
      provider: row.provider,
      providerId: row.external_place_id,
      candidateKind: row.candidate_kind,
      completedAt: row.updated_at,
    })));
  } catch (error) {
    return dataFailure(
      'get-completed-experience-history',
      error,
      "We couldn't load completed experiences right now.",
    );
  }
};
