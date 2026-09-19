import type { ActivityCandidate } from '@/src/features/discovery/activityCandidate';
import type { DiscoveryCandidate } from '@/src/types/place';
import {
  evaluateCandidateEligibility,
  type EligibilityContext,
  type EligibilityDecision,
} from '../eligibility';
import {
  classifyResultPriority,
  mapEligibilityReasonToResultControl,
  strongestResultControlDisposition,
} from './policy';
import { evaluateRouteControl } from './routeControl';
import { evaluateEnvironmentalControl } from './environmentalControl';
import { evaluateSuppressionControl, NO_RESULT_SUPPRESSION } from './suppression';
import type {
  ResultControlDecision,
  ResultControlDisposition,
  ResultControlEvidence,
  ResultControlReason,
} from './types';

const addReason = (reasons: ResultControlReason[], reason: ResultControlReason): void => {
  if (!reasons.includes(reason)) reasons.push(reason);
};

const activityControl = (
  activity: ActivityCandidate | undefined,
): { disposition: ResultControlDisposition; reasons: ResultControlReason[] } => {
  if (!activity) return { disposition: 'ALLOW', reasons: [] };
  const reasons: ResultControlReason[] = [];
  let disposition: ResultControlDisposition = 'ALLOW';
  const eventStatus = activity.eventStatus ?? activity.attributes?.eventStatus;

  if (activity.attributes?.unsafe === true) addReason(reasons, 'UNSAFE');
  if (activity.attributes?.blocked === true) addReason(reasons, 'BLOCKED');
  if (activity.legalUsageStatus !== 'APPROVED') addReason(reasons, 'LEGAL_USAGE_NOT_APPROVED');
  if (eventStatus && /cancelled|canceled/i.test(String(eventStatus))) addReason(reasons, 'EVENT_CANCELLED');

  if (reasons.length > 0) disposition = 'HARD_EXCLUDE';
  if (activity.eligibilityStatus === 'HARD_INVALID' || activity.verificationStatus === 'REJECTED') {
    addReason(reasons, 'PROVIDER_UNVERIFIED');
    disposition = 'HARD_EXCLUDE';
  } else if (
    activity.eligibilityStatus !== 'RECOMMENDATION_ELIGIBLE' ||
    activity.verificationStatus !== 'VERIFIED'
  ) {
    addReason(reasons, 'PROVIDER_UNVERIFIED');
    disposition = strongestResultControlDisposition([disposition, 'REQUIRE_VERIFICATION']);
  }
  return { disposition, reasons };
};

const evaluateWithEligibility = (
  candidate: DiscoveryCandidate,
  eligibilityDecision: EligibilityDecision,
  evidence: ResultControlEvidence = {},
  requestedDateTime = '',
): ResultControlDecision => {
  const reasons = eligibilityDecision.reasons.map(mapEligibilityReasonToResultControl);
  const dispositions: ResultControlDisposition[] = [eligibilityDecision.eligible ? 'ALLOW' : 'HARD_EXCLUDE'];

  const activity = activityControl(evidence.activityCandidate);
  dispositions.push(activity.disposition);
  activity.reasons.forEach((reason) => addReason(reasons, reason));

  const environmentalControl = evidence.environmentalAssessmentRequired
    ? evaluateEnvironmentalControl(
        candidate,
        requestedDateTime,
        evidence.environmentalContext,
        evidence.activityCandidate,
      )
    : undefined;
  if (environmentalControl) {
    dispositions.push(environmentalControl.disposition);
    environmentalControl.reasons.forEach((reason) => addReason(reasons, reason));
  }

  const suppression = evaluateSuppressionControl(evidence.suppression ?? NO_RESULT_SUPPRESSION);
  dispositions.push(suppression.disposition);
  if (suppression.status !== 'NONE') addReason(reasons, 'SUPPRESSED_IDENTITY');

  const routeControl = evidence.route ? evaluateRouteControl(evidence.route) : undefined;
  if (routeControl) {
    dispositions.push(routeControl.disposition);
    routeControl.reasons.forEach((reason) => addReason(reasons, reason));
  }

  return {
    disposition: strongestResultControlDisposition(dispositions),
    reasons,
    eligibilityDecision,
    ...(routeControl ? { routeControl } : {}),
    ...(environmentalControl ? { environmentalControl } : {}),
    suppression,
    priorityClass: classifyResultPriority(candidate),
  };
};

export const evaluateResultControl = (
  candidate: DiscoveryCandidate,
  context: EligibilityContext,
  evidence: ResultControlEvidence = {},
): ResultControlDecision => evaluateWithEligibility(
  candidate,
  evaluateCandidateEligibility(candidate, context),
  evidence,
  context.requestedDateTime,
);

export const evaluateResultControlWithEligibility = evaluateWithEligibility;

export const isResultControlCandidate = (value: unknown): value is DiscoveryCandidate => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return candidate.kind !== 'DISCOVERY_LEAD' &&
    typeof candidate.id === 'string' &&
    typeof candidate.provider === 'string' &&
    typeof candidate.providerId === 'string' &&
    typeof candidate.latitude === 'number' &&
    typeof candidate.longitude === 'number' &&
    Array.isArray(candidate.tags);
};
