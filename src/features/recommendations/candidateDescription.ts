import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import { isSafeSourceUrl } from '@/src/utils/safeSourceUrl';

export { isSafeSourceUrl } from '@/src/utils/safeSourceUrl';

export const MAX_CARD_DESCRIPTION_LENGTH = 220;

const sentence = (value: string): string => /[.!?]$/.test(value) ? value : `${value}.`;

const cleanProse = (value: string): string => value
  .replace(/<[^>]*>/g, ' ')
  .replace(/[\u0000-\u001F\u007F]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

export const truncateCandidateDescription = (
  value: string,
  maximumLength = MAX_CARD_DESCRIPTION_LENGTH,
): string => {
  const clean = cleanProse(value);
  if (clean.length <= maximumLength) return clean;
  const slice = clean.slice(0, Math.max(1, maximumLength - 1));
  const wordBoundary = slice.lastIndexOf(' ');
  const truncated = wordBoundary >= Math.floor(maximumLength * 0.65)
    ? slice.slice(0, wordBoundary)
    : slice;
  return `${truncated.trimEnd()}…`;
};

const humanize = (value: string): string => value
  .replaceAll('_', ' ')
  .replace(/\b\w/g, (character) => character.toUpperCase());

const formatVerifiedEventTime = (candidate: Extract<DiscoveryCandidate, { kind: 'EVENT' }>): string | undefined => {
  if (!candidate.timeZone || !Number.isFinite(Date.parse(candidate.startsAt))) return undefined;
  try {
    return new Intl.DateTimeFormat('en-AU', {
      timeZone: candidate.timeZone,
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(candidate.startsAt));
  } catch { return undefined; }
};

export const getCandidateDescription = (candidate: DiscoveryCandidate): string => {
  const verified = cleanProse(candidate.description ?? '');
  if (verified) return truncateCandidateDescription(sentence(verified));

  const kind = humanize(candidate.category?.trim() || (isEventCandidate(candidate) ? 'event' : candidate.kind === 'ACTIVITY' ? 'activity' : 'place'));
  if (isEventCandidate(candidate)) {
    const venue = candidate.venueName?.trim();
    const when = formatVerifiedEventTime(candidate);
    return truncateCandidateDescription(`Scheduled ${kind.toLowerCase()}${venue ? ` at ${venue}` : ''}${when ? ` on ${when}` : ''}.`);
  }
  if (candidate.address?.trim()) {
    const distance = candidate.distanceKm === undefined ? '' : `, approximately ${candidate.distanceKm} km away`;
    return truncateCandidateDescription(`${kind} at ${cleanProse(candidate.address)}${distance}.`);
  }
  if (candidate.distanceKm !== undefined) return `${kind} approximately ${candidate.distanceKm} km away.`;
  return `${kind} near the selected location.`;
};

export interface CandidateReadMoreLink {
  url: string;
  label: 'Website' | 'Read more';
  sourceType?: string;
}

export const getCandidateReadMoreLink = (candidate: DiscoveryCandidate): CandidateReadMoreLink | undefined => {
  if (isEventCandidate(candidate)) {
    const url = [candidate.ticketUrl, candidate.sourceUrl].find(isSafeSourceUrl);
    return url ? { url, label: 'Read more', ...(candidate.sourceType ? { sourceType: candidate.sourceType } : {}) } : undefined;
  }

  if (isSafeSourceUrl(candidate.officialWebsiteUrl)) {
    return { url: candidate.officialWebsiteUrl, label: 'Website', sourceType: 'official_site' };
  }
  const url = [candidate.sourceUrl, candidate.googleMapsUri].find(isSafeSourceUrl);
  return url ? { url, label: 'Read more', ...(candidate.sourceType ? { sourceType: candidate.sourceType } : {}) } : undefined;
};

export const getCandidateSourceUrl = (candidate: DiscoveryCandidate): string | undefined => {
  return getCandidateReadMoreLink(candidate)?.url;
};

export const getCandidateReadMoreLabel = (candidate: DiscoveryCandidate): CandidateReadMoreLink['label'] =>
  getCandidateReadMoreLink(candidate)?.label ?? 'Read more';

export const getCandidateReadMoreSourceType = (candidate: DiscoveryCandidate): string | undefined =>
  getCandidateReadMoreLink(candidate)?.sourceType;

export const getSourceNameForProvider = (provider: string): string | undefined => {
  if (provider === 'ticketmaster') return 'Ticketmaster';
  if (provider === 'google_places') return 'Google Maps';
  if (provider === 'mock') return 'SponSays demo';
  return undefined;
};

export const getCandidateSourceName = (candidate: DiscoveryCandidate): string | undefined =>
  cleanProse(candidate.sourceName ?? '') || getSourceNameForProvider(candidate.provider);
