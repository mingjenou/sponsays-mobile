import type { SearchBudget, SearchDepth } from './types';

export const SEARCH_BUDGETS: Readonly<Record<SearchDepth, SearchBudget>> = Object.freeze({
  QUICK: Object.freeze({
    depth: 'QUICK', maxQueries: 2, maxProviderCalls: 3, maxWebSearchCalls: 2,
    maxVerificationCalls: 1, maxLatencyMs: 2_500,
  }),
  NORMAL: Object.freeze({
    depth: 'NORMAL', maxQueries: 6, maxProviderCalls: 8, maxWebSearchCalls: 4,
    maxVerificationCalls: 3, maxLatencyMs: 6_000,
  }),
  DEEP: Object.freeze({
    depth: 'DEEP', maxQueries: 12, maxProviderCalls: 16, maxWebSearchCalls: 8,
    maxVerificationCalls: 6, maxLatencyMs: 12_000,
  }),
});

export const getSearchBudget = (depth: SearchDepth = 'NORMAL'): SearchBudget => SEARCH_BUDGETS[depth];
