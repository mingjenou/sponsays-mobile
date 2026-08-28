import type { DiscoveryContext } from '../context';
import { requiresLiveVerification } from './currentStateVerification';
import { resolveFreshnessPolicy } from './freshnessPolicy';
import { classifySearchIntents } from './intentClassifier';
import { getSearchBudget } from './searchBudget';
import { calculateSearchConfidence, shouldStopSearching, type SearchConfidence } from './searchConfidence';
import { createSearchPlan } from './searchPlanner';
import { planSearchRecovery, type SearchRecoveryAction } from './searchRecovery';
import { resolveTemporalRequest } from './temporalResolver';
import type { PlannedSearchQuery, ResolvedSearchRequest, SearchDepth, SearchPlan } from './types';
import type { WebSearchGateway, WebSearchLead } from './webSearchGateway';

export interface SearchExecutionDiagnostic {
  readonly queryId: string;
  readonly status: 'SUCCESS' | 'DISABLED' | 'FAILED';
  readonly leadCount: number;
  readonly latencyMs: number;
  readonly recoveryStage: PlannedSearchQuery['recoveryStage'];
}

export interface SearchOrchestrationResult {
  readonly request: ResolvedSearchRequest;
  readonly plan: SearchPlan;
  readonly leads: readonly WebSearchLead[];
  readonly confidence: SearchConfidence;
  readonly recoveryActions: readonly SearchRecoveryAction[];
  readonly diagnostics: readonly SearchExecutionDiagnostic[];
  readonly saturated: boolean;
}

export interface SearchOrchestratorOptions {
  readonly depth?: SearchDepth;
  readonly now?: Date;
}

const dedupeLeads = (leads: readonly WebSearchLead[]): WebSearchLead[] => {
  const byUrl = new Map<string, WebSearchLead>();
  leads.forEach((lead) => {
    if (!byUrl.has(lead.url)) byUrl.set(lead.url, lead);
  });
  return [...byUrl.values()];
};

export const createResolvedSearchRequest = (
  query: string,
  discoveryContext: DiscoveryContext,
  depth: SearchDepth = 'NORMAL',
  now: Date = new Date(),
): ResolvedSearchRequest => {
  const temporal = resolveTemporalRequest(query, discoveryContext, now);
  const discoveryIntents = classifySearchIntents(query, discoveryContext);
  const freshnessPolicy = resolveFreshnessPolicy(discoveryIntents, query, temporal.resolvedTimeWindows, now);
  return {
    originalQuery: query,
    discoveryContext,
    resolvedTimeWindows: temporal.resolvedTimeWindows,
    temporalPrecedence: temporal.precedence,
    ...(temporal.queryExpression ? { resolvedTemporalExpression: temporal.queryExpression } : {}),
    ...(temporal.issue ? { temporalIssue: temporal.issue } : {}),
    discoveryIntents,
    freshnessPolicy,
    searchBudget: getSearchBudget(depth),
    requiresLiveVerification: requiresLiveVerification(discoveryIntents, freshnessPolicy, query),
  };
};

const confidenceFor = (
  plan: SearchPlan,
  executedCount: number,
  successful: readonly PlannedSearchQuery[],
  leads: readonly WebSearchLead[],
  now: Date,
): SearchConfidence => calculateSearchConfidence({
  plannedQueryCount: plan.plannedQueries.length,
  executedQueryCount: executedCount,
  successfulQueryCount: successful.length,
  requestedWindowCount: plan.resolvedTimeWindows.length,
  coveredWindowCount: new Set(successful.map(({ timeWindow }) => timeWindow.dateKey)).size,
  requestedIntents: plan.discoveryIntents,
  coveredIntents: successful.map(({ intent }) => intent),
  leads,
  freshnessPolicy: plan.freshnessPolicy,
  now,
});

/** M1 orchestration is dependency-injected and evidence-only; it is not wired into Do. */
export const orchestrateSearch = async (
  query: string,
  discoveryContext: DiscoveryContext,
  gateway: WebSearchGateway,
  options: SearchOrchestratorOptions = {},
): Promise<SearchOrchestrationResult> => {
  const now = options.now ?? new Date();
  const request = createResolvedSearchRequest(query, discoveryContext, options.depth, now);
  const plan = createSearchPlan(request);
  const queue = [...plan.plannedQueries];
  const leads: WebSearchLead[] = [];
  const successful: PlannedSearchQuery[] = [];
  const diagnostics: SearchExecutionDiagnostic[] = [];
  const recoveryActions: SearchRecoveryAction[] = [];
  let webCalls = 0;
  const executionStartedAt = Date.now();

  while (queue.length > 0 && webCalls < plan.searchBudget.maxWebSearchCalls &&
    diagnostics.length < plan.searchBudget.maxQueries &&
    Date.now() - executionStartedAt < plan.searchBudget.maxLatencyMs) {
    const plannedQuery = queue.shift()!;
    const result = await gateway.search(plannedQuery);
    webCalls += 1;
    diagnostics.push({
      queryId: plannedQuery.id,
      status: result.status,
      leadCount: result.leads.length,
      latencyMs: result.latencyMs,
      recoveryStage: plannedQuery.recoveryStage,
    });
    if (result.status === 'SUCCESS') {
      successful.push(plannedQuery);
      leads.push(...result.leads);
    }
    const uniqueLeads = dedupeLeads(leads);
    const confidence = confidenceFor(plan, diagnostics.length, successful, uniqueLeads, now);
    if (shouldStopSearching(confidence, 6, plan.searchBudget.maxWebSearchCalls - webCalls)) break;
    if (result.status !== 'SUCCESS' || result.leads.length < 2) {
      const recovery = planSearchRecovery(plannedQuery, diagnostics.length, plan.searchBudget);
      if (recovery) {
        recoveryActions.push(recovery.action);
        queue.unshift(recovery.query);
      }
    }
  }
  const uniqueLeads = dedupeLeads(leads);
  const confidence = confidenceFor(plan, diagnostics.length, successful, uniqueLeads, now);
  return {
    request,
    plan,
    leads: uniqueLeads,
    confidence,
    recoveryActions,
    diagnostics,
    saturated: shouldStopSearching(confidence),
  };
};

export class SearchIntelligenceOrchestrator {
  constructor(private readonly gateway: WebSearchGateway) {}

  execute(
    query: string,
    discoveryContext: DiscoveryContext,
    options: SearchOrchestratorOptions = {},
  ): Promise<SearchOrchestrationResult> {
    return orchestrateSearch(query, discoveryContext, this.gateway, options);
  }
}
