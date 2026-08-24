import type {
  PlaceCandidate,
  PlaceOpeningHoursDate,
  PlaceOpeningHoursPeriod,
  PlaceOpeningHoursPoint,
} from '@/src/types/place';
import { isValidIanaTimeZone } from './zonedWhen';

export type PlaceOpeningStatus = 'OPEN' | 'CLOSED' | 'UNKNOWN';

interface LocalDateTimeParts extends PlaceOpeningHoursDate {
  weekday: number;
  hour: number;
  minute: number;
}

const pad = (value: number): string => String(value).padStart(2, '0');
const dateKey = (value: PlaceOpeningHoursDate): string =>
  `${value.year}-${pad(value.month)}-${pad(value.day)}`;

const validDate = (value: Date): boolean => Number.isFinite(value.getTime());

const localParts = (instant: Date, timeZone: string): LocalDateTimeParts | undefined => {
  if (!validDate(instant) || !isValidIanaTimeZone(timeZone)) return undefined;
  const formatted = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(formatted.find((item) => item.type === type)?.value);
  const value = {
    year: part('year'),
    month: part('month'),
    day: part('day'),
    hour: part('hour'),
    minute: part('minute'),
  };
  if (!Object.values(value).every(Number.isFinite)) return undefined;
  const weekday = new Date(Date.UTC(value.year, value.month - 1, value.day, 12)).getUTCDay();
  return { ...value, weekday };
};

const validPoint = (point: PlaceOpeningHoursPoint | undefined): point is PlaceOpeningHoursPoint =>
  Boolean(point) && Number.isInteger(point!.day) && point!.day >= 0 && point!.day <= 6 &&
  Number.isInteger(point!.hour) && point!.hour >= 0 && point!.hour <= 23 &&
  Number.isInteger(point!.minute) && point!.minute >= 0 && point!.minute <= 59;

const weekMinute = (point: PlaceOpeningHoursPoint): number =>
  point.day * 24 * 60 + point.hour * 60 + point.minute;

const isAlwaysOpen = (period: PlaceOpeningHoursPeriod): boolean =>
  validPoint(period.open) && !period.close && period.open.hour === 0 && period.open.minute === 0;

const weeklyPeriodContains = (period: PlaceOpeningHoursPeriod, requestedMinute: number): boolean => {
  if (!validPoint(period.open)) return false;
  if (isAlwaysOpen(period)) return true;
  if (!validPoint(period.close)) return false;
  const open = weekMinute(period.open);
  let close = weekMinute(period.close);
  if (close <= open) close += 7 * 24 * 60;
  return (requestedMinute >= open && requestedMinute < close) ||
    (requestedMinute + 7 * 24 * 60 >= open && requestedMinute + 7 * 24 * 60 < close);
};

const civilMinute = (point: PlaceOpeningHoursPoint): number | undefined => {
  if (!point.date || !validPoint(point)) return undefined;
  const day = Date.UTC(point.date.year, point.date.month - 1, point.date.day) / 60_000;
  return day + point.hour * 60 + point.minute;
};

const datedPeriodContains = (period: PlaceOpeningHoursPeriod, requested: LocalDateTimeParts): boolean => {
  if (isAlwaysOpen(period)) return true;
  const open = civilMinute(period.open);
  const close = period.close ? civilMinute(period.close) : undefined;
  if (open === undefined || close === undefined) return false;
  const requestedMinute = Date.UTC(requested.year, requested.month - 1, requested.day) / 60_000 +
    requested.hour * 60 + requested.minute;
  return requestedMinute >= open && requestedMinute < close;
};

const isSpecialDay = (days: readonly PlaceOpeningHoursDate[] | undefined, requested: LocalDateTimeParts): boolean =>
  Boolean(days?.some((day) => dateKey(day) === dateKey(requested)));

const WEEK_MINUTES = 7 * 24 * 60;

const weeklyPeriodsCoverWholeWeek = (periods: readonly PlaceOpeningHoursPeriod[]): boolean => {
  const covered = new Uint8Array(WEEK_MINUTES);
  for (const period of periods) {
    if (!validPoint(period.open)) continue;
    if (isAlwaysOpen(period)) return true;
    if (!validPoint(period.close)) continue;
    const open = weekMinute(period.open);
    let close = weekMinute(period.close);
    if (close <= open) close += WEEK_MINUTES;
    for (let minute = open; minute < close; minute += 1) covered[minute % WEEK_MINUTES] = 1;
  }
  return covered.every((minute) => minute === 1);
};

export const hasVerifiedTwentyFourHourSchedule = (candidate: PlaceCandidate): boolean =>
  Boolean(candidate.regularOpeningPeriods?.length) &&
  weeklyPeriodsCoverWholeWeek(candidate.regularOpeningPeriods!);

const periodsCoverRequestedDay = (
  periods: readonly PlaceOpeningHoursPeriod[],
  requested: LocalDateTimeParts,
): boolean => {
  for (let minute = 0; minute < 24 * 60; minute += 1) {
    const point = { ...requested, hour: Math.floor(minute / 60), minute: minute % 60 };
    if (!periods.some((period) => period.open.date || period.close?.date
      ? datedPeriodContains(period, point)
      : weeklyPeriodContains(period, point.weekday * 24 * 60 + minute))) return false;
  }
  return true;
};

export const isTwentyFourHourPlace = (
  candidate: PlaceCandidate,
  requestedDateTime: string,
  timeZone: string,
): boolean => {
  const requested = localParts(new Date(requestedDateTime), timeZone);
  if (!requested) return false;
  if (isSpecialDay(candidate.currentOpeningSpecialDays, requested)) {
    return Boolean(candidate.currentOpeningPeriods?.length) &&
      periodsCoverRequestedDay(candidate.currentOpeningPeriods!, requested);
  }
  return Boolean(candidate.regularOpeningPeriods?.length) &&
    weeklyPeriodsCoverWholeWeek(candidate.regularOpeningPeriods!);
};

const remainingWeeklyOpenMinutes = (
  periods: readonly PlaceOpeningHoursPeriod[],
  requested: LocalDateTimeParts,
): number | undefined => {
  const requestedMinute = requested.weekday * 24 * 60 + requested.hour * 60 + requested.minute;
  const remaining = periods.flatMap((period) => {
    if (!validPoint(period.open)) return [];
    if (isAlwaysOpen(period)) return [Number.POSITIVE_INFINITY];
    if (!validPoint(period.close)) return [];
    const open = weekMinute(period.open);
    let close = weekMinute(period.close);
    if (close <= open) close += WEEK_MINUTES;
    const adjustedRequested = requestedMinute < open ? requestedMinute + WEEK_MINUTES : requestedMinute;
    return adjustedRequested >= open && adjustedRequested < close
      ? [close - adjustedRequested]
      : [];
  });
  return remaining.length ? Math.max(...remaining) : undefined;
};

const remainingDatedOpenMinutes = (
  periods: readonly PlaceOpeningHoursPeriod[],
  requested: LocalDateTimeParts,
): number | undefined => {
  const requestedMinute = Date.UTC(requested.year, requested.month - 1, requested.day) / 60_000 +
    requested.hour * 60 + requested.minute;
  const remaining = periods.flatMap((period) => {
    const open = civilMinute(period.open);
    const close = period.close ? civilMinute(period.close) : undefined;
    if (open === undefined || close === undefined) return [];
    return requestedMinute >= open && requestedMinute < close ? [close - requestedMinute] : [];
  });
  return remaining.length ? Math.max(...remaining) : undefined;
};

/** Verified remaining place availability at the requested local moment. */
export const getPlaceRemainingOpenMinutes = (
  candidate: PlaceCandidate,
  requestedDateTime: string,
  timeZone: string,
): number | undefined => {
  const requested = localParts(new Date(requestedDateTime), timeZone);
  if (!requested) return undefined;
  if (isTwentyFourHourPlace(candidate, requestedDateTime, timeZone)) return Number.POSITIVE_INFINITY;

  const datedCurrentPeriods = candidate.currentOpeningPeriods?.filter((period) =>
    Boolean(period.open.date || period.close?.date));
  if (datedCurrentPeriods?.length) {
    const remaining = remainingDatedOpenMinutes(datedCurrentPeriods, requested);
    if (remaining !== undefined || isSpecialDay(candidate.currentOpeningSpecialDays, requested)) return remaining;
  }
  if (isSpecialDay(candidate.currentOpeningSpecialDays, requested)) {
    return candidate.currentOpeningPeriods
      ? remainingWeeklyOpenMinutes(candidate.currentOpeningPeriods, requested)
      : undefined;
  }
  return candidate.regularOpeningPeriods
    ? remainingWeeklyOpenMinutes(candidate.regularOpeningPeriods, requested)
    : undefined;
};

export const getPlaceOpeningStatusAt = (
  candidate: PlaceCandidate,
  requestedDateTime: string,
  timeZone: string,
): PlaceOpeningStatus => {
  const requested = localParts(new Date(requestedDateTime), timeZone);
  if (!requested) return 'UNKNOWN';

  if (isSpecialDay(candidate.currentOpeningSpecialDays, requested)) {
    if (!candidate.currentOpeningPeriods) return 'UNKNOWN';
    return candidate.currentOpeningPeriods.some((period) =>
      period.open.date || period.close?.date
        ? datedPeriodContains(period, requested)
        : weeklyPeriodContains(period, requested.weekday * 24 * 60 + requested.hour * 60 + requested.minute))
      ? 'OPEN'
      : 'CLOSED';
  }

  if (!candidate.regularOpeningPeriods) return 'UNKNOWN';
  const requestedMinute = requested.weekday * 24 * 60 + requested.hour * 60 + requested.minute;
  return candidate.regularOpeningPeriods.some((period) => weeklyPeriodContains(period, requestedMinute))
    ? 'OPEN'
    : 'CLOSED';
};

export const isPlaceOpenAt = (
  candidate: PlaceCandidate,
  requestedDateTime: string,
  timeZone: string,
): boolean => getPlaceOpeningStatusAt(candidate, requestedDateTime, timeZone) === 'OPEN';
