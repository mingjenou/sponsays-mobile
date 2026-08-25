import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import { isSafeReadMoreUrl } from '@/src/utils/safeSourceUrl';
import { isTwentyFourHourPlace } from '@/src/features/discovery/placeAvailability';
import type { CandidatePresentationContext } from './candidatePresentation';
import { getVerifiedCandidateTypes } from './candidateAction';

export { isSafeReadMoreUrl, isSafeSourceUrl } from '@/src/utils/safeSourceUrl';

export const MAX_CARD_DESCRIPTION_LENGTH = 220;

const sentence = (value: string): string => /[.!?]$/.test(value) ? value : `${value}.`;

const cleanProse = (value: string): string => value
  .replace(/<[^>]*>/g, ' ')
  .replace(/[\u0000-\u001F\u007F]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const usefulProviderProse = (candidate: DiscoveryCandidate): string | undefined => {
  const source = cleanProse(candidate.description ?? '')
    .replace(/\b(terms and conditions|ticket limits?|refund policy|privacy policy|all sales are final)\b.*$/i, '')
    .trim();
  if (!source) return undefined;
  const titlePattern = candidate.name.trim().split(/[^a-z0-9]+/i)
    .filter(Boolean)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('[^a-z0-9]+');
  const withoutDuplicateTitle = titlePattern
    ? source.replace(new RegExp(`^${titlePattern}\\s*(?:presents\\s+|[-–—:,.]+\\s*)?`, 'i'), '').trim()
    : source;
  const normalized = withoutDuplicateTitle
    ? withoutDuplicateTitle.charAt(0).toUpperCase() + withoutDuplicateTitle.slice(1)
    : '';
  return normalized.length >= 30 ? sentence(normalized) : undefined;
};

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

const eventContextLabel = (candidate: Extract<DiscoveryCandidate, { kind: 'EVENT' }>): string => {
  const values = [candidate.eventSubGenre, candidate.eventGenre, candidate.eventSegment, candidate.category]
    .filter((value): value is string => Boolean(value?.trim()));
  const normalized = values.map((value) => value.toLowerCase().replace(/[^a-z0-9]+/g, '_'));
  if (normalized.some((value) => ['comedy', 'comedy_show', 'stand_up_comedy'].includes(value))) return 'Comedy show';
  if (normalized.some((value) => ['musical', 'musical_theatre', 'musical_theater'].includes(value))) return 'Musical';
  if (normalized.some((value) => ['music', 'live_music', 'rock', 'jazz'].includes(value))) {
    const genre = cleanProse(candidate.eventSubGenre ?? candidate.eventGenre ?? '');
    return genre && !/^music$/i.test(genre) ? `${genre} music event` : 'Live music event';
  }
  if (normalized.some((value) => ['sport', 'sports', 'sporting_event', 'basketball', 'football', 'soccer'].includes(value))) {
    const genre = cleanProse(candidate.eventSubGenre ?? candidate.eventGenre ?? '');
    return genre && !/^sports?$/i.test(genre) ? `${genre} event` : 'Sporting event';
  }
  if (normalized.some((value) => ['arts_theatre', 'arts_theater', 'theatre', 'theater', 'performing_arts'].includes(value))) {
    const genre = cleanProse(candidate.eventSubGenre ?? candidate.eventGenre ?? '');
    return genre ? `${genre} performance` : 'Theatre performance';
  }
  const category = cleanProse(candidate.category ?? '');
  return category && !/^event$/i.test(category) ? `${category} event` : 'Event';
};

export const getCandidateDescription = (
  candidate: DiscoveryCandidate,
  presentation?: CandidatePresentationContext,
): string => {
  const verified = usefulProviderProse(candidate);
  if (isEventCandidate(candidate)) {
    const venue = candidate.venueName?.trim();
    const when = formatVerifiedEventTime(candidate);
    const context = `${eventContextLabel(candidate)}${venue ? ` at ${cleanProse(venue)}` : ''}${when ? ` on ${when}` : ''}.`;
    return truncateCandidateDescription(verified ? `${context} ${verified}` : context);
  }
  if (verified) return truncateCandidateDescription(verified);
  const types = getVerifiedCandidateTypes(candidate);
  const twentyFourHour = presentation
    ? isTwentyFourHourPlace(candidate, presentation.requestedDateTime, presentation.timeZone)
    : false;
  if (types.has('bakery')) {
    return twentyFourHour
      ? 'Open around the clock, this bakery gives you a late-night stop for something baked when many nearby venues have closed.'
      : 'Stop by this bakery for something baked while it is available for your selected time.';
  }
  const cuisine = ['japanese', 'italian', 'thai', 'indian', 'mexican'].find((value) =>
    types.has(`${value}_restaurant`));
  if (cuisine) {
    const label = cuisine.charAt(0).toUpperCase() + cuisine.slice(1);
    return `${label} food is the focus here. Check the official details before you decide.`;
  }
  if (types.has('escape_room')) {
    return 'Take on an escape room and see whether your group can solve it before time runs out.';
  }
  if (types.has('movie_theater')) {
    return 'Choose a screening at this cinema and check current session details before you commit.';
  }
  const kind = humanize(candidate.category?.trim() || (candidate.kind === 'ACTIVITY' ? 'activity' : 'place'));
  if (candidate.address?.trim()) {
    const distance = candidate.distanceKm === undefined ? '' : `, approximately ${candidate.distanceKm} km away`;
    return truncateCandidateDescription(`${kind} at ${cleanProse(candidate.address)}${distance}.`);
  }
  if (candidate.distanceKm !== undefined) return `${kind} approximately ${candidate.distanceKm} km away.`;
  return `${kind} near the selected location.`;
};

export interface CandidateReadMoreLink {
  url: string;
  label: 'Read More';
  sourceType?: string;
}

export const getCandidateReadMoreLink = (candidate: DiscoveryCandidate): CandidateReadMoreLink | undefined => {
  if (isEventCandidate(candidate)) {
    const url = [candidate.ticketUrl, candidate.sourceUrl].find(isSafeReadMoreUrl);
    return url ? { url, label: 'Read More', ...(candidate.sourceType ? { sourceType: candidate.sourceType } : {}) } : undefined;
  }

  if (isSafeReadMoreUrl(candidate.officialWebsiteUrl)) {
    return { url: candidate.officialWebsiteUrl, label: 'Read More', sourceType: 'official_site' };
  }
  const url = [candidate.sourceUrl].find(isSafeReadMoreUrl);
  return url ? { url, label: 'Read More', ...(candidate.sourceType ? { sourceType: candidate.sourceType } : {}) } : undefined;
};

export const getCandidateReadMoreUrl = (candidate: DiscoveryCandidate): string | undefined => {
  return getCandidateReadMoreLink(candidate)?.url;
};

export const getCandidateReadMoreLabel = (candidate: DiscoveryCandidate): CandidateReadMoreLink['label'] =>
  getCandidateReadMoreLink(candidate)?.label ?? 'Read More';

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
