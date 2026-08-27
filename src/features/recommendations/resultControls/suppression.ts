import type { DiscoveryCandidate } from '@/src/types/place';
import type {
  CandidateSuppressionProvider,
  ResultSuppressionEvidence,
  SuppressionControlDecision,
} from './types';

export const NO_RESULT_SUPPRESSION: ResultSuppressionEvidence = { status: 'NONE' };

export const noResultSuppressionProvider: CandidateSuppressionProvider = {
  getEvidence: () => NO_RESULT_SUPPRESSION,
};

export const evaluateSuppressionControl = (
  evidence: ResultSuppressionEvidence,
): SuppressionControlDecision => {
  if (evidence.status === 'SUPPRESSED') {
    return { disposition: 'HARD_EXCLUDE', status: evidence.status, reason: evidence.reason };
  }
  if (evidence.status === 'REVIEW_REQUIRED') {
    return { disposition: 'REQUIRE_VERIFICATION', status: evidence.status, reason: evidence.reason };
  }
  return { disposition: 'ALLOW', status: 'NONE' };
};

export const getSuppressionEvidence = (
  provider: CandidateSuppressionProvider,
  candidate: DiscoveryCandidate,
): ResultSuppressionEvidence => provider.getEvidence(candidate);
