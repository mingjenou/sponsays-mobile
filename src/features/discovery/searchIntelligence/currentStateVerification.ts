import type { ActivityCandidate } from '../activityCandidate';
import type { DiscoverySearchIntent, SearchFreshnessPolicy } from './types';

export const requiresLiveVerification = (
  intents: readonly DiscoverySearchIntent[],
  policy: SearchFreshnessPolicy,
  originalQuery = '',
): boolean => policy.requiresLiveVerification || intents.some((intent) =>
  intent === 'right_now' || intent === 'whats_on' || intent === 'live_music' || intent === 'limited_time') ||
  /\b(today|tonight|tomorrow|this (?:afternoon|evening|weekend)|next (?:two|2) hours?|open|available|tickets?|current|events?)\b/i.test(originalQuery);

export const candidateNeedsCurrentStateVerification = (
  candidate: ActivityCandidate,
  policy: SearchFreshnessPolicy,
  now: Date = new Date(),
): boolean => {
  if (!policy.requiresLiveVerification) return false;
  const verifiedAt = candidate.freshness.lastVerifiedAt ?? candidate.freshness.retrievedAt;
  const ageMinutes = (now.getTime() - Date.parse(verifiedAt)) / 60_000;
  return !Number.isFinite(ageMinutes) || ageMinutes > policy.maximumAgeMinutes ||
    candidate.verificationStatus !== 'VERIFIED';
};
