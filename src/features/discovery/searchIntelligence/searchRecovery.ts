import type { DiscoverySourceClass } from '../sourceRegistry';
import type { PlannedSearchQuery, SearchBudget } from './types';

export type SearchRecoveryAction =
  | 'WIDEN_TERMS'
  | 'BROADEN_GEOGRAPHY_WITHIN_CAP'
  | 'ALTERNATE_SOURCE_CLASS'
  | 'OFFICIAL_SOURCE_ESCALATION';

export interface SearchRecoveryDecision {
  readonly action: SearchRecoveryAction;
  readonly query: PlannedSearchQuery;
}

export interface SearchRecoveryPolicy {
  next(query: PlannedSearchQuery, attemptedQueryCount: number, budget: SearchBudget): SearchRecoveryDecision | undefined;
}

const alternateSources = (sources: readonly DiscoverySourceClass[]): DiscoverySourceClass[] =>
  [...new Set<DiscoverySourceClass>([...sources, 'TOURISM', 'STRUCTURED_EVENTS', 'WEB_DISCOVERY'])];

/** Planner-level recovery only; provider-specific retries remain owned by existing adapters. */
export const planSearchRecovery = (
  query: PlannedSearchQuery,
  attemptedQueryCount: number,
  budget: SearchBudget,
): SearchRecoveryDecision | undefined => {
  if (attemptedQueryCount >= budget.maxQueries || query.recoveryStage === 'OFFICIAL_ESCALATION') return undefined;
  if (query.recoveryStage === 'PRIMARY') {
    return {
      action: 'WIDEN_TERMS',
      query: { ...query, id: `${query.id}-wide`, query: `${query.query} guide listings`, priority: query.priority - 20, recoveryStage: 'WIDENED' },
    };
  }
  if (query.recoveryStage === 'WIDENED') {
    return {
      action: 'BROADEN_GEOGRAPHY_WITHIN_CAP',
      query: {
        ...query,
        id: `${query.id}-geo`,
        priority: query.priority - 20,
        recoveryStage: 'GEOGRAPHY_WIDENED',
        geographyStrategy: 'WIDER_WITHIN_PRODUCT_CAP',
      },
    };
  }
  if (query.recoveryStage === 'GEOGRAPHY_WIDENED') {
    return {
      action: 'ALTERNATE_SOURCE_CLASS',
      query: { ...query, id: `${query.id}-sources`, sourceClasses: alternateSources(query.sourceClasses), priority: query.priority - 20, recoveryStage: 'ALTERNATE_SOURCE' },
    };
  }
  return {
    action: 'OFFICIAL_SOURCE_ESCALATION',
    query: {
      ...query,
      id: `${query.id}-official`,
      query: `${query.query} official`,
      sourceClasses: ['STRUCTURED_EVENTS', 'TOURISM'],
      priority: query.priority - 20,
      recoveryStage: 'OFFICIAL_ESCALATION',
    },
  };
};

export const boundedSearchRecoveryPolicy: SearchRecoveryPolicy = {
  next: planSearchRecovery,
};
