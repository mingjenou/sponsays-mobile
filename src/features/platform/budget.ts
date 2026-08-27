import type { DiscoveryBudget } from '@/src/features/discovery/types';

export type SemanticBudget = 'FREE' | 'LOW' | 'MODERATE' | 'HIGH' | 'FLEXIBLE';

const TO_SEMANTIC: Readonly<Record<DiscoveryBudget, SemanticBudget>> = {
  free: 'FREE',
  '$': 'LOW',
  '$$': 'MODERATE',
  '$$$': 'HIGH',
  flexible: 'FLEXIBLE',
};

const TO_COMPATIBILITY: Readonly<Record<SemanticBudget, DiscoveryBudget>> = {
  FREE: 'free',
  LOW: '$',
  MODERATE: '$$',
  HIGH: '$$$',
  FLEXIBLE: 'flexible',
};

export const toSemanticBudget = (budget: DiscoveryBudget): SemanticBudget => TO_SEMANTIC[budget];
export const toDiscoveryBudget = (budget: SemanticBudget): DiscoveryBudget => TO_COMPATIBILITY[budget];

const MAXIMUM_PRICE_LEVEL: Readonly<Partial<Record<SemanticBudget, number>>> = {
  FREE: 0,
  LOW: 1,
  MODERATE: 2,
  HIGH: 3,
};

/** Existing symbolic presets map through semantic meaning; no currency is inferred. */
export const getMaximumPriceLevelForBudget = (budget: DiscoveryBudget): number | undefined =>
  MAXIMUM_PRICE_LEVEL[toSemanticBudget(budget)];
