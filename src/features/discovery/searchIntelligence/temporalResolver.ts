import type { DiscoveryContext } from '../context';
import { getZonedDateKey, getZonedTimeKey, resolveZonedDateTime } from '../zonedWhen';
import type { ResolvedTimeWindow, TemporalResolution } from './types';
import {
  GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS,
  GLOBAL_MVP_WEEK_CONVENTION,
} from '../../platform/temporalPolicy';

const weekdayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

const addCalendarDays = (dateKey: string, days: number): string => {
  const [year, month, day] = dateKey.split('-').map(Number);
  const value = new Date(Date.UTC(year!, month! - 1, day! + days, 12));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`;
};

const calendarWeekday = (dateKey: string): number => {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day!, 12)).getUTCDay();
};

const windowFor = (
  dateKey: string,
  startTime: string,
  endTime: string,
  timeZone: string,
  label: string,
  endDateKey = dateKey,
): ResolvedTimeWindow => ({
  startsAt: resolveZonedDateTime(dateKey, startTime, timeZone),
  endsAt: resolveZonedDateTime(endDateKey, endTime, timeZone),
  timeZone,
  dateKey,
  label,
});

const filterWindow = (context: DiscoveryContext): ResolvedTimeWindow => {
  const startsAt = context.requestedDateTime;
  const durationMinutes = context.filters?.availability === 'flexible'
    ? 180
    : Number(context.filters?.availability ?? 180);
  return {
    startsAt,
    endsAt: new Date(Date.parse(startsAt) + durationMinutes * 60_000).toISOString(),
    timeZone: context.timeZone,
    dateKey: getZonedDateKey(new Date(startsAt), context.timeZone),
    label: context.temporalMode === 'NOW' ? 'Now' : 'Selected time',
  };
};

const nextWeekday = (today: string, weekday: number): string => {
  const delta = ((weekday - calendarWeekday(today) + 7) % 7) || 7;
  return addCalendarDays(today, delta);
};

const eachDay = (start: string, count: number, timeZone: string, label: string): ResolvedTimeWindow[] =>
  Array.from({ length: count }, (_unused, index) => {
    const dateKey = addCalendarDays(start, index);
    return windowFor(dateKey, GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.fullDay.startTime,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.fullDay.endTime, timeZone, `${label} · ${dateKey}`);
  });

interface QueryTimeResolution {
  expression: string;
  windows: ResolvedTimeWindow[];
  issue?: TemporalResolution['issue'];
}

const remainingWindowFor = (
  dateKey: string,
  startTime: string,
  endTime: string,
  timeZone: string,
  label: string,
  now: Date,
): Pick<QueryTimeResolution, 'windows' | 'issue'> => {
  const scheduled = windowFor(dateKey, startTime, endTime, timeZone, label);
  if (now.getTime() > Date.parse(scheduled.endsAt)) {
    return { windows: [], issue: 'WINDOW_ALREADY_PASSED' };
  }
  return {
    windows: [{
      ...scheduled,
      startsAt: now.getTime() > Date.parse(scheduled.startsAt) ? now.toISOString() : scheduled.startsAt,
    }],
  };
};

const resolveQueryTime = (
  query: string,
  context: DiscoveryContext,
  now: Date,
): QueryTimeResolution | undefined => {
  const normalized = query.toLowerCase();
  const timeZone = context.timeZone;
  const today = getZonedDateKey(now, timeZone);
  const nowTime = getZonedTimeKey(now, timeZone);

  const nextHours = normalized.match(/\bnext (?:two|2) hours?\b/);
  if (nextHours) {
    return { expression: nextHours[0], windows: [{
      startsAt: now.toISOString(), endsAt: new Date(now.getTime() + 2 * 60 * 60_000).toISOString(),
      timeZone, dateKey: today, label: 'Next two hours',
    }] };
  }
  const immediate = normalized.match(/\bright now\b|\bnow\b/);
  if (immediate) {
    return { expression: immediate[0], windows: [{
      startsAt: now.toISOString(), endsAt: new Date(now.getTime() + 2 * 60 * 60_000).toISOString(),
      timeZone, dateKey: today, label: 'Right now',
    }] };
  }
  const range = normalized.match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+(?:to|through|until|-)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
  if (range) {
    const startDay = weekdayNames.indexOf(range[1] as typeof weekdayNames[number]);
    const endDay = weekdayNames.indexOf(range[2] as typeof weekdayNames[number]);
    const start = nextWeekday(today, startDay);
    const count = ((endDay - startDay + 7) % 7) + 1;
    return { expression: range[0], windows: eachDay(start, count, timeZone, range[0]) };
  }
  if (/\bthis weekend\b/.test(normalized)) {
    const weekday = calendarWeekday(today);
    if (weekday === GLOBAL_MVP_WEEK_CONVENTION.weekendDays[1]) {
      const remaining = remainingWindowFor(today, GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.fullDay.startTime,
        GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.fullDay.endTime, timeZone, 'This weekend · Sunday', now);
      return { expression: 'this weekend', ...remaining };
    }
    if (weekday === GLOBAL_MVP_WEEK_CONVENTION.weekendDays[0]) {
      const saturday = remainingWindowFor(today, GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.fullDay.startTime,
        GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.fullDay.endTime, timeZone, 'This weekend · Saturday', now);
      return {
        expression: 'this weekend',
        windows: [...saturday.windows, ...eachDay(addCalendarDays(today, 1), 1, timeZone, 'This weekend')],
        ...(saturday.issue ? { issue: saturday.issue } : {}),
      };
    }
    const saturday = nextWeekday(today, GLOBAL_MVP_WEEK_CONVENTION.weekendDays[0]);
    return { expression: 'this weekend', windows: eachDay(saturday, 2, timeZone, 'This weekend') };
  }
  const nextDay = normalized.match(/\bnext (monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
  if (nextDay) {
    const weekday = weekdayNames.indexOf(nextDay[1] as typeof weekdayNames[number]);
    const dateKey = nextWeekday(today, weekday);
    return { expression: nextDay[0], windows: [windowFor(dateKey,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.fullDay.startTime,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.fullDay.endTime, timeZone, nextDay[0])] };
  }
  if (/\btomorrow\b/.test(normalized)) {
    const dateKey = addCalendarDays(today, 1);
    return { expression: 'tomorrow', windows: [windowFor(dateKey,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.fullDay.startTime,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.fullDay.endTime, timeZone, 'Tomorrow')] };
  }
  const evening = normalized.match(/\btonight\b|\bthis evening\b/);
  if (evening) {
    return { expression: evening[0], ...remainingWindowFor(today,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.tonight.startTime,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.tonight.endTime, timeZone, 'Tonight', now) };
  }
  if (/\bthis afternoon\b/.test(normalized)) {
    return { expression: 'this afternoon', ...remainingWindowFor(today,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.afternoon.startTime,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.afternoon.endTime, timeZone, 'This afternoon', now) };
  }
  if (/\bafter dinner\b/.test(normalized)) {
    return { expression: 'after dinner', ...remainingWindowFor(today,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.afterDinner.startTime,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.afterDinner.endTime, timeZone, 'After dinner', now) };
  }
  const beforeTen = normalized.match(/\bbefore 10\s*(?:pm)?\b/);
  if (beforeTen) {
    return { expression: beforeTen[0], ...remainingWindowFor(today, nowTime,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.beforeTenPm.endTime, timeZone, 'Before 10pm', now) };
  }
  if (/\btoday\b/.test(normalized)) {
    return { expression: 'today', ...remainingWindowFor(today, nowTime,
      GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS.fullDay.endTime, timeZone, 'Today', now) };
  }
  return undefined;
};

const overlaps = (left: ResolvedTimeWindow, right: ResolvedTimeWindow): boolean =>
  Date.parse(left.startsAt) <= Date.parse(right.endsAt) && Date.parse(right.startsAt) <= Date.parse(left.endsAt);

/** Resolves words against the destination timezone carried by the authoritative DiscoveryContext. */
export const resolveTemporalRequest = (
  query: string,
  context: DiscoveryContext,
  now: Date = new Date(),
): TemporalResolution => {
  const selected = filterWindow(context);
  const queryTime = resolveQueryTime(query, context, now);
  if (!queryTime) {
    return {
      resolvedTimeWindows: [selected],
      precedence: context.temporalMode === 'FUTURE' ? 'FILTER_TIME' : 'INHERITED',
    };
  }
  if (context.temporalMode === 'FUTURE' && !queryTime.windows.some((window) => overlaps(window, selected))) {
    return {
      resolvedTimeWindows: [selected],
      precedence: 'CONFLICT',
      queryExpression: queryTime.expression,
      conflict: { queryTimeWindows: queryTime.windows, filterTimeWindow: selected },
    };
  }
  return {
    resolvedTimeWindows: queryTime.windows,
    precedence: 'QUERY_TIME',
    queryExpression: queryTime.expression,
    ...(queryTime.issue ? { issue: queryTime.issue } : {}),
  };
};
