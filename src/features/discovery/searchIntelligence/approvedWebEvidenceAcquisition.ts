import { entityResolution } from '../entityResolution';
import type { ActivityCandidate } from '../activityCandidate';
import type { DiscoveryContext } from '../context';
import {
  approvedStructuredWebSourcesFor,
  createSourceRegistry,
  mvpSourceRegistry,
} from '../sourceRegistry';
import { projectVerifiedStructuredEvent } from '../structuredEvent';
import type { DiscoveryCandidate } from '@/src/types/place';
import { createResolvedSearchRequest } from './searchOrchestrator';
import { createSearchPlan } from './searchPlanner';
import { SupabaseWebSearchGateway } from './supabaseWebSearchGateway';
import { verifyExtractedWebEvidence } from './webEvidenceVerification';
import type { WebEvidenceInspectionGateway } from './webSearchGateway';

export interface ApprovedWebEvidenceResult {
  readonly canonicalCandidates: readonly ActivityCandidate[];
  readonly recommendationCandidates: readonly DiscoveryCandidate[];
  readonly diagnostics: {
    readonly attempted: boolean;
    readonly leadCount: number;
    readonly inspectedSourceCount: number;
    readonly verifiedEventCount: number;
    readonly sourceNotApprovedCount: number;
    readonly status: 'SUCCESS' | 'DISABLED' | 'FAILED' | 'NO_APPROVED_QUERY';
  };
}

const emptyResult = (
  status: ApprovedWebEvidenceResult['diagnostics']['status'],
  attempted = false,
): ApprovedWebEvidenceResult => ({
  canonicalCandidates: [],
  recommendationCandidates: [],
  diagnostics: {
    attempted,
    leadCount: 0,
    inspectedSourceCount: 0,
    verifiedEventCount: 0,
    sourceNotApprovedCount: 0,
    status,
  },
});

/**
 * Executes exactly one bounded approved-source inspection request. Raw search
 * leads never cross this boundary into ActivityCandidate or recommendation types.
 */
export const acquireApprovedWebEvidence = async (
  context: DiscoveryContext,
  now: Date,
  gateway: WebEvidenceInspectionGateway = new SupabaseWebSearchGateway({ context }),
): Promise<ApprovedWebEvidenceResult> => {
  const approvedSources = approvedStructuredWebSourcesFor(mvpSourceRegistry, {
    countryCode: context.coarseLocality?.countryCode,
    region: context.coarseLocality?.regionLabel,
    city: context.coarseLocality?.localityLabel,
  });
  if (approvedSources.length === 0) return emptyResult('NO_APPROVED_QUERY');
  const request = createResolvedSearchRequest(
    context.query.trim() || 'official events and local experiences',
    context,
    'QUICK',
    now,
  );
  const plan = createSearchPlan(request);
  const planned = plan.plannedQueries.find(({ sourceClasses }) =>
    sourceClasses.some((sourceClass) =>
      sourceClass === 'STRUCTURED_EVENTS' || sourceClass === 'TOURISM' || sourceClass === 'WEB_DISCOVERY'));
  if (!planned) return emptyResult('NO_APPROVED_QUERY');
  const gatewayResult = await gateway.inspectStructuredEvents(planned);
  if (gatewayResult.status !== 'SUCCESS') return emptyResult(gatewayResult.status, true);
  const verified = verifyExtractedWebEvidence({
    inspections: gatewayResult.inspections,
    timeWindows: request.resolvedTimeWindows,
    freshnessPolicy: request.freshnessPolicy,
    discoveryIntents: request.discoveryIntents,
    originalQuery: request.originalQuery,
    sourceRegistry: createSourceRegistry(approvedSources),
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
    canonicalCandidates,
    recommendationCandidates: canonicalCandidates.flatMap((candidate) =>
      candidate.recommendationCandidate ? [candidate.recommendationCandidate] : []),
    diagnostics: {
      attempted: true,
      leadCount: gatewayResult.leads.length,
      inspectedSourceCount: gatewayResult.inspections.length,
      verifiedEventCount: canonicalCandidates.length,
      sourceNotApprovedCount: verified.diagnostics.sourceNotApprovedCount,
      status: 'SUCCESS',
    },
  };
};
