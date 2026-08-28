import type { Tables, TablesInsert } from '@/src/services/supabase/database.types';
import type { DataServiceResult } from '@/src/services/supabase/service';

export const RECOMMENDATION_REPORT_REASONS = [
  'CLOSED_OR_GONE',
  'EVENT_CANCELLED_OR_OVER',
  'INCORRECT_INFORMATION',
  'WRONG_LOCATION',
  'UNSAFE',
  'INAPPROPRIATE',
  'DUPLICATE_OR_WRONG_RESULT',
  'OTHER',
] as const;

export type RecommendationReportReason = typeof RECOMMENDATION_REPORT_REASONS[number];
export type RecommendationReport = Tables<'recommendation_reports'>;

export interface CreateRecommendationReportInput {
  recommendationId: string;
  reason: RecommendationReportReason;
  notes?: string;
}

export const normalizeRecommendationReportInput = (
  input: CreateRecommendationReportInput,
): TablesInsert<'recommendation_reports'> | undefined => {
  const recommendationId = input.recommendationId.trim();
  const notes = input.notes?.trim() ?? '';
  if (!recommendationId || !RECOMMENDATION_REPORT_REASONS.includes(input.reason) || notes.length > 500) {
    return undefined;
  }
  return {
    recommendation_id: recommendationId,
    reason: input.reason,
    ...(notes ? { notes } : { notes: null }),
  };
};

export const createRecommendationReport = async (
  input: CreateRecommendationReportInput,
): Promise<DataServiceResult<RecommendationReport>> => {
  const values = normalizeRecommendationReportInput(input);
  if (!values) {
    return {
      data: null,
      error: { code: 'request_failed', message: "We couldn't submit that report right now. Try again." },
      authenticated: false,
    };
  }
  const {
    dataFailure,
    dataSuccess,
    getAuthenticatedContext,
    noAuthenticatedUser,
    withRequestTimeout,
  } = await import('@/src/services/supabase/service');
  const context = await getAuthenticatedContext();
  if (!context) return noAuthenticatedUser();

  try {
    const { data, error } = await withRequestTimeout(
      context.client.from('recommendation_reports').insert(values).select('*').single(),
      'create-recommendation-report',
    );
    if (error) {
      return dataFailure(
        'create-recommendation-report',
        error,
        "We couldn't submit that report right now. Try again.",
      );
    }
    return dataSuccess(data);
  } catch (error) {
    return dataFailure(
      'create-recommendation-report',
      error,
      "We couldn't submit that report right now. Try again.",
    );
  }
};
