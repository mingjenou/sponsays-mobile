import type { DiscoverySourceClass } from '../sourceRegistry';
import { expandSearchQuery } from './queryExpander';
import type {
  DiscoverySearchIntent,
  PlannedSearchQuery,
  ResolvedSearchRequest,
  SearchPlan,
} from './types';

const sourceClassesFor = (intent: DiscoverySearchIntent): readonly DiscoverySourceClass[] => {
  if (intent === 'whats_on' || intent === 'live_music' || intent === 'limited_time' || intent === 'sports') {
    return ['EVENTS', 'STRUCTURED_EVENTS', 'WEB_DISCOVERY'];
  }
  if (intent === 'local_experience' || intent === 'tourist_highlights' || intent === 'trip_discovery') {
    return ['TOURISM', 'PLACES', 'WEB_DISCOVERY'];
  }
  return ['PLACES', 'WEB_DISCOVERY'];
};

export const createSearchPlan = (request: ResolvedSearchRequest): SearchPlan => {
  const plannedQueries: PlannedSearchQuery[] = [];
  const groups = request.resolvedTimeWindows.flatMap((timeWindow, windowIndex) =>
    request.discoveryIntents.map((intent, intentIndex) => ({
      timeWindow,
      windowIndex,
      intent,
      intentIndex,
      expansions: expandSearchQuery(
        request.originalQuery,
        intent,
        timeWindow,
        request.discoveryContext.coarseLocality?.localityLabel ?? request.discoveryContext.locationLabel,
        request.resolvedTemporalExpression,
      ),
    })),
  );
  const maximumExpansions = Math.max(0, ...groups.map(({ expansions }) => expansions.length));
  for (let expansionIndex = 0; expansionIndex < maximumExpansions; expansionIndex += 1) {
    groups.forEach(({ timeWindow, windowIndex, intent, intentIndex, expansions }) => {
      const query = expansions[expansionIndex];
      if (query && plannedQueries.length < request.searchBudget.maxQueries) {
        plannedQueries.push({
          id: `q-${windowIndex + 1}-${intentIndex + 1}-${expansionIndex + 1}`,
          query,
          intent,
          timeWindow,
          priority: 100 - windowIndex * 10 - intentIndex * 3 - expansionIndex,
          sourceClasses: sourceClassesFor(intent),
          requiresVerification: request.requiresLiveVerification,
          freshnessRequirement: request.freshnessPolicy.requirement,
          geographyStrategy: 'PRIMARY',
          recoveryStage: 'PRIMARY',
        });
      }
    });
  }
  const sourceClasses = [...new Set(plannedQueries.flatMap(({ sourceClasses }) => sourceClasses))];
  return {
    originalQuery: request.originalQuery,
    discoveryContext: request.discoveryContext,
    resolvedTimeWindows: request.resolvedTimeWindows,
    discoveryIntents: request.discoveryIntents,
    plannedQueries,
    sourceClasses,
    freshnessPolicy: request.freshnessPolicy,
    searchBudget: request.searchBudget,
    requiresLiveVerification: request.requiresLiveVerification,
  };
};

/** Aggregate diagnostics deliberately omit exact coordinates. */
export const createSearchPlanDebugSummary = (plan: SearchPlan): Record<string, unknown> => ({
  locationMode: plan.discoveryContext.locationMode,
  locationLabel: plan.discoveryContext.locationLabel,
  timeZone: plan.discoveryContext.timeZone,
  temporalMode: plan.discoveryContext.temporalMode,
  queryCount: plan.plannedQueries.length,
  intentCount: plan.discoveryIntents.length,
  windowCount: plan.resolvedTimeWindows.length,
  sourceClasses: plan.sourceClasses,
  budgetDepth: plan.searchBudget.depth,
  requiresLiveVerification: plan.requiresLiveVerification,
});
