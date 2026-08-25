import { getVerifiedCandidateTypes } from './candidateAction';
import {
  getExperienceActionabilityScore,
  getLocalDistinctivenessScore,
} from './experienceQuality';
import { classifyOutdoorNatureEvidence } from './outdoorNature';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';

export const SPONSAYS_DECISION_LANES = [
  'ACTIVE_ACTIVITY',
  'FOOD',
  'NATURE_OUTDOORS',
  'CITY_DISCOVERY',
  'ENTERTAINMENT',
  'LIVE_OR_TEMPORARY',
  'UNIQUE_EXPERIENCE',
  'SOCIAL_NIGHTLIFE',
  'CAFE_DESSERT',
  'FLEX',
] as const;

export type SponSaysDecisionLane = typeof SPONSAYS_DECISION_LANES[number];

const hasAny = (types: ReadonlySet<string>, values: readonly string[]): boolean =>
  values.some((value) => types.has(value));

const ACTIVE_TYPES = [
  'adventure_sports_center', 'amusement_center', 'amusement_park', 'bowling',
  'bowling_alley', 'escape_room', 'go_karting_venue', 'indoor_playground',
  'karaoke', 'karaoke_bar', 'miniature_golf_course', 'paintball_center',
  'recreation', 'video_arcade',
] as const;
const ENTERTAINMENT_TYPES = [
  'casino', 'cinema', 'comedy', 'comedy_club', 'movie_theater', 'opera_house',
  'performing_arts_theater', 'philharmonic_hall', 'theater', 'theatre',
] as const;
const LIVE_TYPES = ['concert_hall', 'event_venue', 'live_music', 'live_music_venue'] as const;
const CITY_TYPES = [
  'art_gallery', 'cultural_center', 'cultural_landmark', 'gallery',
  'historical_landmark', 'history_museum', 'museum', 'observation_deck', 'plaza',
] as const;
const UNIQUE_TYPES = [
  'aquarium', 'planetarium', 'tourist_attraction', 'vineyard', 'visitor_center', 'zoo',
] as const;
const NIGHTLIFE_TYPES = [
  'bar', 'bar_and_grill', 'beer_garden', 'brewpub', 'cocktail_bar', 'night_club', 'pub',
] as const;
const CAFE_DESSERT_TYPES = [
  'bakery', 'cafe', 'candy_store', 'coffee_shop', 'dessert_shop', 'ice_cream_shop',
] as const;

export const classifySponSaysDecisionLane = (
  candidate: DiscoveryCandidate,
): SponSaysDecisionLane => {
  if (isEventCandidate(candidate)) return 'LIVE_OR_TEMPORARY';
  const types = getVerifiedCandidateTypes(candidate);
  if (hasAny(types, ACTIVE_TYPES)) return 'ACTIVE_ACTIVITY';
  if (classifyOutdoorNatureEvidence(candidate).isOutdoorNature) return 'NATURE_OUTDOORS';
  if (hasAny(types, LIVE_TYPES)) return 'LIVE_OR_TEMPORARY';
  if (hasAny(types, ENTERTAINMENT_TYPES)) return 'ENTERTAINMENT';
  if (hasAny(types, NIGHTLIFE_TYPES)) return 'SOCIAL_NIGHTLIFE';
  if (hasAny(types, CAFE_DESSERT_TYPES)) return 'CAFE_DESSERT';
  if (hasAny(types, CITY_TYPES)) return 'CITY_DISCOVERY';
  if (hasAny(types, UNIQUE_TYPES)) return 'UNIQUE_EXPERIENCE';
  if ([...types].some((type) => type === 'restaurant' || type.endsWith('_restaurant')) ||
    hasAny(types, ['food', 'meal_takeaway'])) return 'FOOD';
  return 'FLEX';
};

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

/** Internal "glad they went" signal; never displayed as a match score. */
export const getExperienceOpportunityScore = (candidate: DiscoveryCandidate): number => {
  const quality = isEventCandidate(candidate)
    ? 0.65
    : clamp01(((candidate.rating ?? 3.5) - 3) / 2) * 0.75 +
      clamp01(Math.log10((candidate.userRatingCount ?? candidate.reviewCount ?? 1) + 1) / 4) * 0.25;
  const scarcity = isEventCandidate(candidate) ? candidate.opportunityScarcity : 0;
  return clamp01(
    getExperienceActionabilityScore(candidate) * 0.34 +
    getLocalDistinctivenessScore(candidate) * 0.28 +
    quality * 0.23 +
    scarcity * 0.15,
  );
};

export const getAvailableDecisionLanes = (
  candidates: readonly DiscoveryCandidate[],
): SponSaysDecisionLane[] => {
  const lanes = [...new Set(candidates.map(classifySponSaysDecisionLane))];
  const material = lanes.filter((lane) => lane !== 'FLEX');
  return material.length ? material : lanes;
};

export const createRandomizedDecisionLaneOrder = (
  candidates: readonly DiscoveryCandidate[],
  random: () => number = Math.random,
): SponSaysDecisionLane[] => {
  const lanes = getAvailableDecisionLanes(candidates);
  for (let index = lanes.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.min(index, Math.max(0, Math.floor(random() * (index + 1))));
    [lanes[index], lanes[swapIndex]] = [lanes[swapIndex]!, lanes[index]!];
  }
  return lanes;
};

export const candidatesForNextDecisionLane = (
  candidates: readonly DiscoveryCandidate[],
  plannedLaneOrder: readonly SponSaysDecisionLane[],
  shownLaneSequence: readonly SponSaysDecisionLane[],
): DiscoveryCandidate[] => {
  const nextLane = plannedLaneOrder.find((lane) => !shownLaneSequence.includes(lane));
  if (!nextLane) return [...candidates];
  const laneCandidates = candidates.filter((candidate) => classifySponSaysDecisionLane(candidate) === nextLane);
  return laneCandidates.length ? laneCandidates : [...candidates];
};
