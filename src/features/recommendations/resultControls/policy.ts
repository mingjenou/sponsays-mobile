import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import type { EligibilityReason } from '../eligibility';
import type {
  ResultControlDisposition,
  ResultControlReason,
  ResultPriorityClass,
} from './types';

const DISPOSITION_PRIORITY: Readonly<Record<ResultControlDisposition, number>> = {
  ALLOW: 0,
  SOFT_CONTROL: 1,
  REQUIRE_VERIFICATION: 2,
  HARD_EXCLUDE: 3,
};

export const strongestResultControlDisposition = (
  dispositions: readonly ResultControlDisposition[],
): ResultControlDisposition => dispositions.reduce<ResultControlDisposition>(
  (strongest, current) => DISPOSITION_PRIORITY[current] > DISPOSITION_PRIORITY[strongest]
    ? current
    : strongest,
  'ALLOW',
);

export const mapEligibilityReasonToResultControl = (
  reason: EligibilityReason,
): ResultControlReason => reason === 'EXPIRED' ? 'EVENT_EXPIRED' : reason;

export const classifyResultPriority = (
  candidate: DiscoveryCandidate,
): ResultPriorityClass => {
  if (!isEventCandidate(candidate)) return 'PERMANENT';
  return candidate.opportunityScarcity > 0 ? 'LIMITED_TIME' : 'NEUTRAL';
};
