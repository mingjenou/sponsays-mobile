import { getZonedTimeKey } from '@/src/features/discovery/zonedWhen';
import { isTwentyFourHourPlace } from '@/src/features/discovery/placeAvailability';
import { getVerifiedCandidateTypes } from './candidateAction';
import { classifyExperienceType, type ExperienceType } from './experienceQuality';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';

export const TEMPORAL_TIME_BANDS = {
  OVERNIGHT: { startMinutes: 0, endMinutes: 4 * 60 },
  EARLY_MORNING: { startMinutes: 4 * 60, endMinutes: 7 * 60 },
  DAY: { startMinutes: 7 * 60, endMinutes: 17 * 60 },
  EVENING: { startMinutes: 17 * 60, endMinutes: 22 * 60 },
  LATE_NIGHT: { startMinutes: 22 * 60, endMinutes: 24 * 60 },
} as const;

export type TemporalTimeBand = keyof typeof TEMPORAL_TIME_BANDS;

export interface TemporalSuitability {
  band: TemporalTimeBand;
  emptySurpriseEligible: boolean;
  score: number;
  twentyFourHourReliability: number;
}

const OVERNIGHT_OUTDOOR_TYPES = new Set([
  'beach',
  'botanical_garden',
  'city_park',
  'garden',
  'hiking_area',
  'national_park',
  'outdoors',
  'park',
  'scenic_point',
  'state_park',
  'trail',
  'walking',
  'walking_trail',
]);

const OVERNIGHT_POSITIVE_TYPES = new Set<ExperienceType>([
  'ARCADE',
  'DARTS',
  'DESSERT_BAKERY',
  'DRINK',
  'EVENT',
  'FOOD',
  'KARAOKE',
  'LIVE_MUSIC',
]);

const localMinutes = (requestedDateTime: string, timeZone: string): number | undefined => {
  const date = new Date(requestedDateTime);
  if (!Number.isFinite(date.getTime())) return undefined;
  try {
    const [hours, minutes] = getZonedTimeKey(date, timeZone).split(':').map(Number);
    return Number.isFinite(hours) && Number.isFinite(minutes) ? hours! * 60 + minutes! : undefined;
  } catch {
    return undefined;
  }
};

export const getTemporalTimeBand = (
  requestedDateTime: string,
  timeZone: string,
): TemporalTimeBand | undefined => {
  const minutes = localMinutes(requestedDateTime, timeZone);
  if (minutes === undefined) return undefined;
  const bands = Object.entries(TEMPORAL_TIME_BANDS) as [
    TemporalTimeBand,
    { startMinutes: number; endMinutes: number },
  ][];
  return bands.find(([, range]) =>
    minutes >= range.startMinutes && minutes < range.endMinutes)?.[0];
};

const isOvernightOutdoor = (candidate: DiscoveryCandidate): boolean => {
  if (isEventCandidate(candidate)) return false;
  if (classifyExperienceType(candidate) === 'OUTDOORS') return true;
  const types = getVerifiedCandidateTypes(candidate);
  return [...types].some((type) => OVERNIGHT_OUTDOOR_TYPES.has(type));
};

export const getTemporalSuitability = (
  candidate: DiscoveryCandidate,
  requestedDateTime: string,
  timeZone: string,
): TemporalSuitability => {
  const band = getTemporalTimeBand(requestedDateTime, timeZone) ?? 'DAY';
  const experienceType = classifyExperienceType(candidate);
  const twentyFourHour = !isEventCandidate(candidate) &&
    isTwentyFourHourPlace(candidate, requestedDateTime, timeZone);

  if (band === 'OVERNIGHT' && isOvernightOutdoor(candidate)) {
    return { band, emptySurpriseEligible: false, score: 0, twentyFourHourReliability: 0 };
  }

  if (band === 'OVERNIGHT') {
    const score = OVERNIGHT_POSITIVE_TYPES.has(experienceType)
      ? 0.95
      : ['CAFE', 'CINEMA', 'RECREATION', 'THEATRE'].includes(experienceType)
        ? 0.82
        : 0.6;
    return {
      band,
      emptySurpriseEligible: true,
      score,
      twentyFourHourReliability: twentyFourHour ? 1 : 0,
    };
  }

  if (band === 'LATE_NIGHT') {
    return {
      band,
      emptySurpriseEligible: true,
      score: isOvernightOutdoor(candidate) ? 0.3 : OVERNIGHT_POSITIVE_TYPES.has(experienceType) ? 0.92 : 0.7,
      twentyFourHourReliability: twentyFourHour ? 0.7 : 0,
    };
  }

  return {
    band,
    emptySurpriseEligible: true,
    score: band === 'EARLY_MORNING' ? 0.72 : band === 'EVENING' ? 0.86 : 0.82,
    twentyFourHourReliability: 0,
  };
};

export const isEmptySurpriseTemporallyEligible = (
  candidate: DiscoveryCandidate,
  requestedDateTime: string,
  timeZone?: string,
): boolean => !timeZone || getTemporalSuitability(candidate, requestedDateTime, timeZone).emptySurpriseEligible;
