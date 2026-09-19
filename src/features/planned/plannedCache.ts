import type { PlannedExperience } from './types';

const cache = new Map<string, PlannedExperience>();

export const cachePlannedExperience = (plan: PlannedExperience): void => { cache.set(plan.id, plan); };
export const getCachedPlannedExperience = (id: string): PlannedExperience | undefined => cache.get(id);
