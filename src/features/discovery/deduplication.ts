import type { DiscoveryCandidate } from '@/src/types/place';

// Deliberately conservative: a venue and an event at that venue remain distinct.
// Cross-provider event identity can be added only when a trustworthy shared ID exists.
export const dedupeDiscoveryCandidates = (
  candidates: DiscoveryCandidate[],
): DiscoveryCandidate[] => {
  const providerIds = new Set<string>();
  const sourcedCoordinates = new Set<string>();
  return candidates.filter((candidate) => {
    const providerIdentity = `${candidate.provider}:${candidate.providerId}`;
    const sourcedCoordinate = [
      candidate.source,
      candidate.kind ?? 'PLACE',
      candidate.name.trim().toLowerCase(),
      candidate.latitude.toFixed(5),
      candidate.longitude.toFixed(5),
    ].join(':');
    if (providerIds.has(providerIdentity) || sourcedCoordinates.has(sourcedCoordinate)) return false;
    providerIds.add(providerIdentity);
    sourcedCoordinates.add(sourcedCoordinate);
    return true;
  });
};
