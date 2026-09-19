import type { ActivityCandidate } from '@/src/features/discovery/activityCandidate';
import type { DiscoveryLocationMode } from '@/src/features/discovery/context';
import type { RouteFeasibilityEvaluation } from '@/src/features/discovery/routeFeasibilityCoordinator';
import type { DiscoveryCandidate } from '@/src/types/place';
import type { EligibilityDecision } from '../eligibility';

export type ResultControlDisposition =
  | 'ALLOW'
  | 'HARD_EXCLUDE'
  | 'REQUIRE_VERIFICATION'
  | 'SOFT_CONTROL';

export type ResultControlReason =
  | 'CLOSED'
  | 'UNKNOWN_OPENING_HOURS'
  | 'EVENT_CANCELLED'
  | 'EVENT_EXPIRED'
  | 'EVENT_ALREADY_STARTED'
  | 'NON_EXPERIENTIAL'
  | 'TEMPORALLY_UNSUITABLE'
  | 'INSUFFICIENT_REMAINING_TIME'
  | 'OUTSIDE_USER_WINDOW'
  | 'OUTSIDE_LOCATION_CONTEXT'
  | 'TOO_FAR_FOR_AVAILABLE_TIME'
  | 'ALREADY_SHOWN'
  | 'FILTER_MISMATCH'
  | 'AGE_INAPPROPRIATE'
  | 'PROVIDER_UNVERIFIED'
  | 'UNSAFE'
  | 'BLOCKED'
  | 'LEGAL_USAGE_NOT_APPROVED'
  | 'SUPPRESSED_IDENTITY'
  | 'ROUTE_MODE_INFEASIBLE'
  | 'ROUTE_EVIDENCE_UNKNOWN';

export type ResultPriorityClass = 'LIMITED_TIME' | 'PERMANENT' | 'NEUTRAL';

export type ResultSuppressionStatus = 'NONE' | 'REVIEW_REQUIRED' | 'SUPPRESSED';

export type ResultSuppressionReason =
  | 'USER_BLOCK'
  | 'SAFETY_REVIEW'
  | 'LEGAL_REVIEW'
  | 'USER_REPORT_THRESHOLD'
  | 'MODERATION_POLICY'
  | 'PROVIDER_SUPPRESSION';

export interface ResultSuppressionEvidence {
  readonly status: ResultSuppressionStatus;
  /** Bounded internal moderation detail; never user-facing. */
  readonly reason?: ResultSuppressionReason;
}

export interface CandidateSuppressionProvider {
  /** Evidence must already be available. Result Controls never performs I/O. */
  getEvidence(candidate: DiscoveryCandidate): ResultSuppressionEvidence;
}

export type TravelModeAuthority = 'EXPLICIT' | 'ASSUMED' | 'UNKNOWN';

export interface ResultRouteControlEvidence {
  readonly evaluation: RouteFeasibilityEvaluation;
  readonly travelModeAuthority: TravelModeAuthority;
  readonly locationMode: DiscoveryLocationMode;
  /** True only for CURRENT mode backed by the physical device origin. */
  readonly authoritativeOrigin: boolean;
}

export interface RouteControlDecision {
  readonly disposition: ResultControlDisposition;
  readonly reasons: readonly ResultControlReason[];
  readonly evidenceStatus: 'CONFIRMED' | 'UNKNOWN';
  readonly travelModeAuthority: TravelModeAuthority;
}

export interface SuppressionControlDecision {
  readonly disposition: ResultControlDisposition;
  readonly status: ResultSuppressionStatus;
  readonly reason?: ResultSuppressionReason;
}

export interface ResultControlEvidence {
  readonly activityCandidate?: ActivityCandidate;
  readonly route?: ResultRouteControlEvidence;
  readonly suppression?: ResultSuppressionEvidence;
}

export interface ResultControlDecision {
  readonly disposition: ResultControlDisposition;
  readonly reasons: readonly ResultControlReason[];
  readonly eligibilityDecision: EligibilityDecision;
  readonly routeControl?: RouteControlDecision;
  readonly suppression?: SuppressionControlDecision;
  readonly priorityClass: ResultPriorityClass;
}

export type ResultControlEvidenceProvider = (
  candidate: DiscoveryCandidate,
) => ResultControlEvidence | undefined;
