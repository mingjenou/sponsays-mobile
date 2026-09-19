import type { DataServiceResult } from '@/src/services/supabase/service';
import type { NewPlannedExperience, PlannedExperience } from './types';

export type AroundMePersistenceState =
  | 'saved-to-account'
  | 'available-locally';

export interface AroundMeAcceptanceDependencies {
  cache: (plan: PlannedExperience) => void;
  saveAuthenticated: (
    plan: NewPlannedExperience,
    expectedUserId: string,
  ) => Promise<DataServiceResult<PlannedExperience>>;
  now?: () => string;
}

export interface AroundMeAcceptance {
  acceptedPlan: PlannedExperience;
  persistence: Promise<AroundMePersistenceState>;
}

export const beginAroundMeAcceptance = (
  plan: NewPlannedExperience,
  userId: string,
  dependencies: AroundMeAcceptanceDependencies,
): AroundMeAcceptance => {
  const now = dependencies.now?.() ?? new Date().toISOString();
  const acceptedPlan: PlannedExperience = {
    ...plan,
    userId,
    createdAt: now,
    updatedAt: now,
  };
  dependencies.cache(acceptedPlan);

  const persistence = dependencies.saveAuthenticated(plan, userId).then((result) => {
    if (!result.authenticated || result.error || !result.data) return 'available-locally' as const;
    dependencies.cache(result.data);
    return 'saved-to-account' as const;
  }).catch(() => 'available-locally' as const);

  return { acceptedPlan, persistence };
};
