import { entityResolution } from '../entityResolution';
import type { ActivityCandidate } from '../activityCandidate';
import type { DiscoveryContext } from '../context';
import { isOpenEndedDiscoveryQuery } from '../openEndedQuery';
import { mvpSourceRegistry, type WebSourceClassification } from '../sourceRegistry';
import { projectVerifiedStructuredEvent } from '../structuredEvent';
import type { DiscoveryCandidate } from '@/src/types/place';
import { createResolvedSearchRequest } from './searchOrchestrator';
import { createSearchPlan } from './searchPlanner';
import { SupabaseWebSearchGateway } from './supabaseWebSearchGateway';
import { verifyExtractedWebEvidence } from './webEvidenceVerification';
import type { WebEvidenceInspectionGateway } from './webSearchGateway';

export interface ClassifiedWebEvidenceResult {
  readonly discoveredPageCandidates: readonly ActivityCandidate[];
  readonly canonicalCandidates: readonly ActivityCandidate[];
  readonly recommendationCandidates: readonly DiscoveryCandidate[];
  readonly diagnostics: {
    readonly attempted: boolean;
    readonly leadCount: number;
    readonly inspectedSourceCount: number;
    readonly verifiedEventCount: number;
    readonly sourceNotApprovedCount: number;
    readonly pageClassificationCounts: Readonly<Record<WebSourceClassification, number>>;
    readonly status: 'SUCCESS' | 'DISABLED' | 'FAILED' | 'NO_SEARCH_QUERY';
  };
}

/** Compatibility name retained for callers compiled against MVP-1.3.0. */
export type ApprovedWebEvidenceResult = ClassifiedWebEvidenceResult;

const emptyResult = (
  status: ClassifiedWebEvidenceResult['diagnostics']['status'],
  attempted = false,
): ClassifiedWebEvidenceResult => ({
  discoveredPageCandidates: [],
  canonicalCandidates: [],
  recommendationCandidates: [],
  diagnostics: {
    attempted,
    leadCount: 0,
    inspectedSourceCount: 0,
    verifiedEventCount: 0,
    sourceNotApprovedCount: 0,
    pageClassificationCounts: { AUTHORITATIVE: 0, CORROBORATED: 0, DISCOVERY_ONLY: 0, SIGNAL_ONLY: 0 },
    status,
  },
});

/**
 * Executes exactly one bounded, location-grounded web search. Every returned
 * page becomes a classified discovery-only ActivityCandidate; only inspected
 * facts that pass authority, corroboration, temporal and freshness policy are
 * projected into recommendation candidates.
 */
export const isAiWebPilotSearch = (query: string, enabled = process.env.EXPO_PUBLIC_AI_WEB_PILOT === 'true') =>
  enabled && query.trim() === '';

export const NO_VERIFIED_WEB_PILOT_RESULT = 'SponSays couldn’t verify an activity or event for this location and time.';

export const acquireClassifiedWebEvidence = async (
  context: DiscoveryContext,
  now: Date,
  gateway: WebEvidenceInspectionGateway = new SupabaseWebSearchGateway({ context }),
  inspectionMode: 'STRUCTURED_EVENT_EVIDENCE' | 'AI_WEB_PILOT' = 'STRUCTURED_EVENT_EVIDENCE',
): Promise<ClassifiedWebEvidenceResult> => {
  // Broad Places and Nearby already cover enduring venues. Spend the single
  // bounded web inspection on dated events for blank/open-ended discovery.
  const webQuery = !context.query.trim() || isOpenEndedDiscoveryQuery(context.query)
    ? 'official events'
    : context.query.trim();
  const request = createResolvedSearchRequest(
    webQuery,
    context,
    'QUICK',
    now,
  );
  const plan = createSearchPlan(request);
  const planned = plan.plannedQueries.find(({ sourceClasses }) =>
    sourceClasses.some((sourceClass) =>
      sourceClass === 'STRUCTURED_EVENTS' || sourceClass === 'TOURISM' || sourceClass === 'WEB_DISCOVERY'));
  if (!planned) return emptyResult('NO_SEARCH_QUERY');
  const gatewayResult = await gateway.inspectStructuredEvents(planned, inspectionMode);
  if (gatewayResult.status !== 'SUCCESS') return emptyResult(gatewayResult.status, true);
  const verified = verifyExtractedWebEvidence({
    inspections: gatewayResult.inspections,
    leads: gatewayResult.leads,
    timeWindows: request.resolvedTimeWindows,
    freshnessPolicy: request.freshnessPolicy,
    discoveryIntents: request.discoveryIntents,
    originalQuery: request.originalQuery,
    sourceRegistry: mvpSourceRegistry,
    coarseLocality: context.coarseLocality,
    now,
  });
  const recommendationReady = verified.evidence.flatMap((evidence) => {
    if (evidence.verificationStatus !== 'VERIFIED' ||
      evidence.temporalConsistency.status !== 'CONSISTENT' || evidence.needsCurrentStateVerification) return [];
    const recommendationCandidate = projectVerifiedStructuredEvent(evidence.candidate, context.timeZone);
    return recommendationCandidate
      ? [{ ...evidence.candidate, recommendationCandidate }]
      : [];
  });
  const canonicalCandidates = entityResolution.resolve(recommendationReady);
  return {
    discoveredPageCandidates: verified.discoveredPageCandidates,
    canonicalCandidates,
    recommendationCandidates: canonicalCandidates.flatMap((candidate) =>
      candidate.recommendationCandidate ? [candidate.recommendationCandidate] : []),
    diagnostics: {
      attempted: true,
      leadCount: gatewayResult.leads.length,
      inspectedSourceCount: gatewayResult.inspections.length,
      verifiedEventCount: canonicalCandidates.length,
      sourceNotApprovedCount: verified.diagnostics.sourceNotApprovedCount,
      pageClassificationCounts: verified.diagnostics.pageClassificationCounts,
      status: 'SUCCESS',
    },
  };
};

export const acquireApprovedWebEvidence = acquireClassifiedWebEvidence;
