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
