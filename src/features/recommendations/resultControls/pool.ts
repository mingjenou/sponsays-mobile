import { getCandidateProviderIdentity } from '@/src/features/recommendations/recommendationHistory';
import type { DiscoveryCandidate } from '@/src/types/place';
import {
  buildEligibleCandidatePool,
  type EligibilityContext,
  type RejectedCandidate,
} from '../eligibility';
import { evaluateResultControlWithEligibility } from './evaluate';
import {
  getSuppressionEvidence,
  noResultSuppressionProvider,
} from './suppression';
import type {
  CandidateSuppressionProvider,
  ResultControlDecision,
  ResultControlEvidenceProvider,
  ResultControlReason,
} from './types';

export interface ResultControlledCandidate {
  readonly candidate: DiscoveryCandidate;
  readonly decision: ResultControlDecision;
}

export interface ResultControlDiagnostics {
  readonly rawCount: number;
  readonly eligibilityAllowedCount: number;
  readonly hardExcludedCount: number;
  readonly requireVerificationCount: number;
  readonly softControlledCount: number;
  readonly reasonCounts: Partial<Record<ResultControlReason, number>>;
  readonly suppressedCount: number;
  readonly routeSoftControlCount: number;
  readonly routeHardExcludeCount: number;
  readonly limitedTimeCount: number;
  readonly exposedOutdoorCount: number;
  readonly environmentalHardExcludeCount: number;
  readonly environmentalVerificationCount: number;
}

export interface ResultControlledPool {
  /** Compatibility shape consumed by ranking, Decision Lanes, and diagnostics. */
  readonly eligibleCandidates: DiscoveryCandidate[];
  readonly rejectedCandidates: ResultControlledCandidate[];
  readonly decisions: Map<string, ResultControlDecision>;
  readonly diagnostics: ResultControlDiagnostics &
    Omit<ReturnType<typeof buildEligibleCandidatePool>['diagnostics'], 'reasonCounts'> & {
      readonly eligibilityReasonCounts: ReturnType<typeof buildEligibleCandidatePool>['diagnostics']['reasonCounts'];
    };
}

export interface BuildResultControlledPoolOptions {
  readonly evidenceFor?: ResultControlEvidenceProvider;
  readonly suppressionProvider?: CandidateSuppressionProvider;
}

export const buildResultControlledPool = (
  candidates: readonly DiscoveryCandidate[],
  context: EligibilityContext,
  options: BuildResultControlledPoolOptions = {},
): ResultControlledPool => {
  const eligibilityPool = buildEligibleCandidatePool(candidates, context);
  const normalized = [
    ...eligibilityPool.eligibleCandidates,
    ...eligibilityPool.rejectedCandidates.map(({ candidate }: RejectedCandidate) => candidate),
  ];
  const decisions = new Map<string, ResultControlDecision>();
  const eligibleCandidates: DiscoveryCandidate[] = [];
  const rejectedCandidates: ResultControlledCandidate[] = [];
  const suppressionProvider = options.suppressionProvider ?? noResultSuppressionProvider;

  normalized.forEach((candidate) => {
    const identity = getCandidateProviderIdentity(candidate);
    const eligibilityDecision = eligibilityPool.decisions.get(identity);
    if (!eligibilityDecision) return;
    const suppliedEvidence = options.evidenceFor?.(candidate);
    const decision = evaluateResultControlWithEligibility(candidate, eligibilityDecision, {
      ...suppliedEvidence,
      suppression: suppliedEvidence?.suppression ?? getSuppressionEvidence(suppressionProvider, candidate),
    }, context.requestedDateTime);
    decisions.set(identity, decision);
    if (decision.disposition === 'ALLOW' || decision.disposition === 'SOFT_CONTROL') {
      eligibleCandidates.push(candidate);
    } else {
      rejectedCandidates.push({ candidate, decision });
    }
  });

  const allDecisions = [...decisions.values()];
  const reasonCounts: Partial<Record<ResultControlReason, number>> = {};
  allDecisions.forEach((decision) => decision.reasons.forEach((reason) => {
    reasonCounts[reason] = (reasonCounts[reason] ?? 0) + 1;
  }));
  const routeHardExcludeCount = allDecisions.filter((decision) =>
    decision.routeControl?.disposition === 'HARD_EXCLUDE').length;
  const routeSoftControlCount = allDecisions.filter((decision) =>
    decision.routeControl?.disposition === 'SOFT_CONTROL').length;
  const suppressedCount = allDecisions.filter((decision) =>
    decision.suppression?.status === 'SUPPRESSED').length;

  return {
    eligibleCandidates,
    rejectedCandidates,
    decisions,
    diagnostics: {
      ...eligibilityPool.diagnostics,
      eligibilityReasonCounts: eligibilityPool.diagnostics.reasonCounts,
      rawCount: candidates.length,
      eligibilityAllowedCount: eligibilityPool.eligibleCandidates.length,
      hardExcludedCount: allDecisions.filter((decision) => decision.disposition === 'HARD_EXCLUDE').length,
      requireVerificationCount: allDecisions.filter((decision) =>
        decision.disposition === 'REQUIRE_VERIFICATION').length,
      softControlledCount: allDecisions.filter((decision) =>
        decision.disposition === 'SOFT_CONTROL').length,
      reasonCounts,
      suppressedCount,
      routeSoftControlCount,
      routeHardExcludeCount,
      limitedTimeCount: allDecisions.filter((decision) => decision.priorityClass === 'LIMITED_TIME').length,
      exposedOutdoorCount: allDecisions.filter((decision) =>
        decision.environmentalControl?.exposure === 'EXPOSED_OUTDOOR').length,
      environmentalHardExcludeCount: allDecisions.filter((decision) =>
        decision.environmentalControl?.disposition === 'HARD_EXCLUDE').length,
      environmentalVerificationCount: allDecisions.filter((decision) =>
        decision.environmentalControl?.disposition === 'REQUIRE_VERIFICATION').length,
    },
  };
};
