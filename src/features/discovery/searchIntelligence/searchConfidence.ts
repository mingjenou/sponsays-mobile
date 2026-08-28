import type { DiscoverySearchIntent, SearchFreshnessPolicy } from './types';
import type { WebSearchLead } from './webSearchGateway';

export interface SearchConfidence {
  readonly queriesPlanned: number;
  readonly queriesExecuted: number;
  readonly providerCount: number;
  readonly providersSuccessful: number;
  readonly candidateCount: number;
  readonly categoryCoverage: number;
  readonly temporalCoverage: number;
  readonly sourceCoverage: number;
  readonly freshnessConfidence: number;
  readonly highConfidenceLeadCount: number;
  readonly overall: number;
}

export interface SearchCoverageInput {
  readonly plannedQueryCount: number;
  readonly executedQueryCount?: number;
  readonly successfulQueryCount: number;
  readonly requestedWindowCount: number;
  readonly coveredWindowCount: number;
  readonly requestedIntents: readonly DiscoverySearchIntent[];
  readonly coveredIntents: readonly DiscoverySearchIntent[];
  readonly leads: readonly WebSearchLead[];
  readonly providerCount?: number;
  readonly providersSuccessful?: number;
  readonly freshnessPolicy?: SearchFreshnessPolicy;
  readonly now?: Date;
}

const ratio = (value: number, total: number): number => total > 0 ? Math.min(1, value / total) : 1;

export const calculateSearchConfidence = (input: SearchCoverageInput): SearchConfidence => {
  const now = input.now ?? new Date();
  const domains = new Set(input.leads.map(({ sourceDomain }) => sourceDomain));
  const policy = input.freshnessPolicy;
  const requiresContentDate = policy?.requirement === 'LIVE' || policy?.requirement === 'CURRENT_DAY';
  const maximumAgeMinutes = policy?.maximumAgeMinutes ?? 7 * 24 * 60;
  const freshLeads = input.leads.filter(({ publishedAt, retrievedAt }) => {
    const timestamp = Date.parse(publishedAt ?? (requiresContentDate ? '' : retrievedAt));
    const ageMinutes = (now.getTime() - timestamp) / 60_000;
    return Number.isFinite(ageMinutes) && ageMinutes >= 0 && ageMinutes <= maximumAgeMinutes;
  });
  const queryCoverage = ratio(input.successfulQueryCount, input.plannedQueryCount);
  const temporalCoverage = ratio(input.coveredWindowCount, input.requestedWindowCount);
  const categoryCoverage = ratio(new Set(input.coveredIntents).size, new Set(input.requestedIntents).size);
  const sourceCoverage = ratio(domains.size, 3);
  const freshnessConfidence = ratio(freshLeads.length, input.leads.length);
  const highConfidenceLeadCount = freshLeads.length;
  const overall = queryCoverage * 0.25 + temporalCoverage * 0.25 + categoryCoverage * 0.2 +
    sourceCoverage * 0.15 + freshnessConfidence * 0.15;
  return {
    queriesPlanned: input.plannedQueryCount,
    queriesExecuted: input.executedQueryCount ?? input.successfulQueryCount,
    providerCount: input.providerCount ?? 1,
    providersSuccessful: input.providersSuccessful ?? (input.successfulQueryCount > 0 ? 1 : 0),
    candidateCount: input.leads.length,
    categoryCoverage,
    temporalCoverage,
    sourceCoverage,
    freshnessConfidence,
    highConfidenceLeadCount,
    overall,
  };
};

export const shouldStopSearching = (
  confidence: SearchConfidence,
  minimumHighConfidenceLeads = 6,
  budgetRemaining = 1,
): boolean => budgetRemaining <= 0 ||
  (confidence.overall >= 0.78 && confidence.highConfidenceLeadCount >= minimumHighConfidenceLeads);
