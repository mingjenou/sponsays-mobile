import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';

const sentence = (value: string): string => /[.!?]$/.test(value) ? value : `${value}.`;

export const getCandidateDescription = (candidate: DiscoveryCandidate): string => {
  const verified = candidate.description?.trim();
  if (verified) return sentence(verified);

  const kind = candidate.category?.trim() || (isEventCandidate(candidate) ? 'Event' : 'Place');
  if (isEventCandidate(candidate)) {
    const when = new Intl.DateTimeFormat('en-AU', { timeZone: candidate.timeZone, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(candidate.startsAt));
    return `${kind} ${when}${candidate.venueName ? ` at ${candidate.venueName}` : ''}.`;
  }
  if (candidate.address?.trim()) return `${kind} at ${candidate.address.trim()}.`;
  if (candidate.distanceKm !== undefined) return `${kind} around ${candidate.distanceKm} km away.`;
  return `${kind} near the selected area.`;
};

export const getCandidateSourceUrl = (candidate: DiscoveryCandidate): string | undefined => {
  const value = candidate.sourceUrl ?? (!isEventCandidate(candidate) ? candidate.googleMapsUri : undefined);
  return value && /^https?:\/\//i.test(value) ? value : undefined;
};
