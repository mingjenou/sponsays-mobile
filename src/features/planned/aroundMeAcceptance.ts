import type { DataServiceResult } from '@/src/services/supabase/service';
import type { NewPlannedExperience, PlannedExperience } from './types';

export type AroundMePersistenceState =
  | 'saved-to-account'
  | 'available-locally'
  | 'saved-on-device';

export interface AroundMeAcceptanceDependencies {
  cache: (plan: PlannedExperience) => void;
  saveAuthenticated: (
    plan: NewPlannedExperience,
    expectedUserId: string,
  ) => Promise<DataServiceResult<PlannedExperience>>;
  saveDemo: (plan: NewPlannedExperience) => Promise<PlannedExperience>;
  now?: () => string;
}

export interface AroundMeAcceptance {
  acceptedPlan: PlannedExperience;
  persistence: Promise<AroundMePersistenceState>;
}

export const beginAroundMeAcceptance = (
  plan: NewPlannedExperience,
  userId: string | null,
  dependencies: AroundMeAcceptanceDependencies,
): AroundMeAcceptance => {
  const now = dependencies.now?.() ?? new Date().toISOString();
  const acceptedPlan: PlannedExperience = {
    ...plan,
    ...(userId ? { userId } : {}),
    createdAt: now,
    updatedAt: now,
  };
  dependencies.cache(acceptedPlan);

  const persistence = userId
    ? dependencies.saveAuthenticated(plan, userId).then((result) => {
        if (!result.authenticated || result.error || !result.data) return 'available-locally' as const;
        dependencies.cache(result.data);
        return 'saved-to-account' as const;
      }).catch(() => 'available-locally' as const)
    : dependencies.saveDemo(plan).then((savedPlan) => {
        dependencies.cache(savedPlan);
        return 'saved-on-device' as const;
      }).catch(() => 'available-locally' as const);

  return { acceptedPlan, persistence };
};
