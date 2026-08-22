import type { DiscoveryCandidate } from '@/src/types/place';

// Deliberately conservative: a venue and an event at that venue remain distinct.
// Cross-provider event identity can be added only when a trustworthy shared ID exists.
export const dedupeDiscoveryCandidates = (
  candidates: DiscoveryCandidate[],
): DiscoveryCandidate[] => candidates.filter((candidate, index, values) =>
  values.findIndex((item) => item.provider === candidate.provider && item.providerId === candidate.providerId) === index);
