import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import { isSafeReadMoreUrl } from '@/src/utils/safeSourceUrl';
import {
  getPlaceOpeningStatusAt,
  isTwentyFourHourPlace,
} from '@/src/features/discovery/placeAvailability';
import { getVerifiedProviderPlaceTypes } from '@/src/features/discovery/explorationSuitability';
import type { CandidatePresentationContext } from './candidatePresentation';
import { getCandidateAction, getVerifiedCandidateTypes } from './candidateAction';
import { GLOBAL_MVP_DISPLAY_LOCALE } from '@/src/features/platform/presentation';

export { isSafeReadMoreUrl, isSafeSourceUrl } from '@/src/utils/safeSourceUrl';

export const MAX_CARD_DESCRIPTION_LENGTH = 320;
const MAX_PROVIDER_PROSE_LENGTH = 180;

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

const hasAny = (types: ReadonlySet<string>, values: readonly string[]): boolean =>
  values.some((value) => types.has(value));

const placeExperienceSentence = (
  candidate: Exclude<DiscoveryCandidate, { kind: 'EVENT' }>,
  types: ReadonlySet<string>,
): string => {
  if (hasAny(types, ['museum', 'art_museum', 'history_museum'])) {
    return 'Spend some time exploring this museum and its collection.';
  }
  if (hasAny(types, ['art_gallery', 'gallery'])) {
    return 'Browse this gallery and spend some time with the art on display.';
  }
  if (hasAny(types, ['cultural_center', 'culture'])) {
    return 'Visit this cultural venue and explore its current programme.';
  }
  if (hasAny(types, ['bowling', 'bowling_alley'])) {
    return 'Head in for a game of bowling and make this an active outing.';
  }
  if (hasAny(types, ['video_arcade', 'arcade'])) {
    return 'Drop into this arcade and choose from the games available.';
  }
  if (hasAny(types, ['karaoke', 'karaoke_bar'])) {
    return 'Choose a song and spend some time at this karaoke venue.';
  }
  if (candidate.liveMusic === true || hasAny(types, ['live_music', 'live_music_venue', 'concert_hall'])) {
    return 'Visit this live music venue and check its current programme before you go.';
  }
  if (hasAny(types, ['comedy', 'comedy_club', 'stand_up_comedy'])) {
    return 'Check the programme at this comedy venue and choose a listed performance.';
  }
  if (hasAny(types, ['performing_arts_theater', 'theatre', 'theater', 'opera_house'])) {
    return 'Check the programme at this theatre and choose a performance that fits your plans.';
  }
  if (types.has('casino')) {
    return 'Visit this casino for its on-site gaming and entertainment.';
  }
  if (hasAny(types, ['botanical_garden', 'botanic_garden'])) {
    return 'Walk through this botanical garden and spend time outdoors among its planted spaces.';
  }
  if (hasAny(types, ['park', 'city_park', 'national_park', 'state_park'])) {
    return 'Head outdoors for a walk or some time in this park.';
  }
  if (hasAny(types, ['hiking_area', 'outdoors', 'walk', 'walking', 'trail'])) {
    return 'Head outdoors and spend some time walking through this area.';
  }
  if (types.has('aquarium')) {
    return 'Visit this aquarium and spend time exploring its aquatic exhibits.';
  }
  if (types.has('zoo')) {
    return 'Visit this zoo and spend time exploring its animal exhibits.';
  }
  if (types.has('vineyard')) {
    return 'Visit this vineyard and check its current visitor options before you go.';
  }
  if (hasAny(types, ['tourist_attraction', 'cultural_landmark', 'historical_landmark', 'observation_deck'])) {
    return 'Explore this attraction and spend some time at the site.';
  }
  if (hasAny(types, ['bar', 'pub', 'night_club', 'cocktail_bar', 'bar_and_grill', 'beer_garden', 'brewpub'])) {
    return 'Stop at this nightlife venue for a drink and a change of scene.';
  }
  if (types.has('bakery')) {
    return 'Stop by this bakery to see what is available.';
  }
  if (hasAny(types, ['cafe', 'coffee_shop', 'coffee'])) {
    return 'Stop at this café for coffee or a casual break.';
  }
  if (hasAny(types, ['dessert_shop', 'ice_cream_shop', 'candy_store'])) {
    return 'Stop here for dessert and make it a quick spontaneous food detour.';
  }
  if (types.has('escape_room')) {
    return 'Take on an escape room and see whether your group can solve it before time runs out.';
  }
  if (types.has('movie_theater')) {
    return 'Choose a screening at this cinema and check current session details before you commit.';
  }
  if (hasAny(types, ['amusement_center', 'amusement_park', 'adventure_sports_center', 'indoor_playground'])) {
    return 'Choose an activity at this entertainment venue and make this an active outing.';
  }
  const cuisine = ['japanese', 'italian', 'thai', 'indian', 'mexican'].find((value) =>
    types.has(`${value}_restaurant`));
  if (cuisine) {
    const label = cuisine.charAt(0).toUpperCase() + cuisine.slice(1);
    return `Make this restaurant your next meal stop, with ${label} food as its verified focus.`;
  }
  if ([...types].some((type) => type === 'restaurant' || type.endsWith('_restaurant')) ||
    types.has('meal_takeaway')) {
    return 'Make this restaurant your next meal stop and check its current menu before you go.';
  }
  const kind = humanize(candidate.category?.trim() || (candidate.kind === 'ACTIVITY' ? 'activity' : 'place'));
  return `Spend some time at this ${kind.toLowerCase()} near the selected location.`;
};

const formatDistance = (distanceKm: number): string =>
  Number.isInteger(distanceKm) ? String(distanceKm) : distanceKm.toFixed(1).replace(/\.0$/, '');

const placeLocationSentence = (
  candidate: Exclude<DiscoveryCandidate, { kind: 'EVENT' }>,
): string | undefined => {
  const address = cleanProse(candidate.address ?? '');
  const distance = candidate.distanceKm === undefined || !Number.isFinite(candidate.distanceKm) || candidate.distanceKm < 0
    ? undefined
    : formatDistance(candidate.distanceKm);
  if (address && distance) return `It is at ${address}, approximately ${distance} km from your search area.`;
  if (address) return `It is at ${address}.`;
  if (distance) return `It is approximately ${distance} km from your search area.`;
  return undefined;
};

const placeAvailabilitySentence = (
  candidate: Exclude<DiscoveryCandidate, { kind: 'EVENT' }>,
  presentation?: CandidatePresentationContext,
): string | undefined => {
  if (!presentation) return undefined;
  if (isTwentyFourHourPlace(candidate, presentation.requestedDateTime, presentation.timeZone)) {
    return 'Open around the clock for the selected time, it remains available when many places are closed.';
  }
  if (presentation.timeMode === 'NOW' && candidate.isOpen === true) {
    return 'It is confirmed open for the selected time.';
  }
  if (presentation.timeMode === 'FUTURE' && getPlaceOpeningStatusAt(
    candidate,
    presentation.requestedDateTime,
    presentation.timeZone,
  ) === 'OPEN') {
    return 'Its verified opening hours cover the selected future time.';
  }
  return undefined;
};

const placeRatingSentence = (
  candidate: Exclude<DiscoveryCandidate, { kind: 'EVENT' }>,
): string | undefined => {
  const reviews = candidate.userRatingCount ?? candidate.reviewCount;
  if (candidate.provider !== 'google_places' || candidate.rating === undefined ||
    !Number.isFinite(candidate.rating) || reviews === undefined || !Number.isFinite(reviews) || reviews < 1) {
    return undefined;
  }
  return `Google Maps lists a ${candidate.rating.toFixed(1)} rating from ${reviews.toLocaleString(GLOBAL_MVP_DISPLAY_LOCALE)} reviews.`;
};

const formatVerifiedEventTime = (candidate: Extract<DiscoveryCandidate, { kind: 'EVENT' }>): string | undefined => {
  if (!candidate.timeZone || !Number.isFinite(Date.parse(candidate.startsAt))) return undefined;
  try {
    return new Intl.DateTimeFormat(GLOBAL_MVP_DISPLAY_LOCALE, {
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
    const context = `${eventContextLabel(candidate)}${venue ? ` at ${cleanProse(venue)}` : ''}.`;
    const schedule = when ? `It starts ${when}, making this a time-specific option.` : undefined;
    const provider = verified ? truncateCandidateDescription(verified, MAX_PROVIDER_PROSE_LENGTH) : undefined;
    return truncateCandidateDescription([context, schedule, provider].filter(Boolean).join(' '));
  }
  const types = getVerifiedCandidateTypes(candidate);
  const provider = verified ? truncateCandidateDescription(verified, MAX_PROVIDER_PROSE_LENGTH) : undefined;
  return truncateCandidateDescription([
    provider,
    placeExperienceSentence(candidate, types),
    placeAvailabilitySentence(candidate, presentation),
    placeLocationSentence(candidate),
    placeRatingSentence(candidate),
  ].filter(Boolean).join(' '));
};

/** Approved official-site event copy is presentation-only, never decision evidence. */
export const getCandidateResultCopy = (
  candidate: DiscoveryCandidate,
  presentation?: CandidatePresentationContext,
): { readonly subheading: string; readonly description: string } => {
  const fallback = {
    subheading: getCandidateAction(candidate),
    description: getCandidateDescription(candidate, presentation),
  };
  if (!isEventCandidate(candidate) && getVerifiedProviderPlaceTypes(candidate).has('bakery') &&
    presentation && isTwentyFourHourPlace(candidate, presentation.requestedDateTime, presentation.timeZone)) {
    return { ...fallback, subheading: 'Stop by this 24-hour bakery.' };
  }
  if (candidate.provider !== 'official_web' || candidate.sourceType !== 'official_site') return fallback;
  const prose = usefulProviderProse(candidate);
  const split = prose?.match(/^(.{20,100}?[.!?])\s+(.{30,})$/);
  if (!split) return fallback;
  return {
    subheading: split[1]!,
    description: getCandidateDescription({ ...candidate, description: split[2] }, presentation),
  };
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
