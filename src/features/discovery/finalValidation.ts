import type { ActivityCandidate } from './activityCandidate';
import type { DiscoveryContext } from './context';

export interface FinalValidationResult {
  readonly valid: boolean;
  readonly reason?: 'CLOSED' | 'EXPIRED' | 'CANCELLED' | 'UNSAFE' | 'BLOCKED' | 'UNVERIFIED' | 'OUT_OF_WINDOW';
  readonly refreshedCandidate?: ActivityCandidate;
}

export interface FinalRecommendationValidator {
  /** Stage 2 hook. Volatile providers may refresh only the selected finalist. */
  validate(candidate: ActivityCandidate, context: DiscoveryContext, now?: Date): Promise<FinalValidationResult>;
}

export const localFinalRecommendationValidator: FinalRecommendationValidator = {
  async validate(candidate, _context, now = new Date()) {
    if (candidate.eligibilityStatus !== 'RECOMMENDATION_ELIGIBLE' || candidate.verificationStatus !== 'VERIFIED') {
      return { valid: false, reason: 'UNVERIFIED' };
    }
    if (candidate.legalUsageStatus !== 'APPROVED') return { valid: false, reason: 'BLOCKED' };
    if (candidate.attributes?.blocked === true) return { valid: false, reason: 'BLOCKED' };
    if (candidate.attributes?.unsafe === true) return { valid: false, reason: 'UNSAFE' };
    if (candidate.attributes?.eventStatus && /cancelled|canceled/i.test(String(candidate.attributes.eventStatus))) {
      return { valid: false, reason: 'CANCELLED' };
    }
    if (candidate.endsAt && Date.parse(candidate.endsAt) < now.getTime()) return { valid: false, reason: 'EXPIRED' };
    if (candidate.openNow === false) return { valid: false, reason: 'CLOSED' };
    return { valid: true };
  },
};
