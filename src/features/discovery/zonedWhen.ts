import type { DiscoveryDateOption } from './when.ts';
import {
  DATE_OPTION_COUNT,
  FIRST_TIME_MINUTES,
  LAST_TIME_MINUTES,
  TIME_INTERVAL_MINUTES,
} from './when.ts';

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

const pad = (value: number): string => String(value).padStart(2, '0');

export const isValidIanaTimeZone = (value: unknown): value is string => {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
};

export const getValidatedDeviceTimeZone = (): string | undefined => {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidIanaTimeZone(timeZone) ? timeZone : undefined;
  } catch {
    return undefined;
  }
};

export const getDeviceTimeZone = (): string => getValidatedDeviceTimeZone() ?? 'UTC';

const partsInZone = (date: Date, timeZone: string): ZonedParts => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
  };
};

export const getZonedDateKey = (date: Date, timeZone: string): string => {
  const value = partsInZone(date, timeZone);
  return `${value.year}-${pad(value.month)}-${pad(value.day)}`;
};

export const getZonedTimeKey = (date: Date, timeZone: string): string => {
  const value = partsInZone(date, timeZone);
  return `${pad(value.hour)}:${pad(value.minute)}`;
};

const parseLocalSelection = (dateKey: string, timeKey: string): ZonedParts => {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hour, minute] = timeKey.split(':').map(Number);
  if (![year, month, day, hour, minute].every(Number.isFinite)) {
    throw new Error('Choose a valid destination date and time.');
  }
  const check = new Date(Date.UTC(year!, month! - 1, day!, hour!, minute!));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month! - 1 ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute
  ) throw new Error('Choose a valid destination date and time.');
  return { year: year!, month: month!, day: day!, hour: hour!, minute: minute! };
};

export const resolveZonedDateTime = (
  dateKey: string,
  timeKey: string,
  timeZone: string,
): string => {
  const wanted = parseLocalSelection(dateKey, timeKey);
  const wantedAsUtc = Date.UTC(wanted.year, wanted.month - 1, wanted.day, wanted.hour, wanted.minute);
  let candidate = wantedAsUtc;
  for (let index = 0; index < 4; index += 1) {
    const observed = partsInZone(new Date(candidate), timeZone);
    const observedAsUtc = Date.UTC(observed.year, observed.month - 1, observed.day, observed.hour, observed.minute);
    candidate += wantedAsUtc - observedAsUtc;
  }
  const resolved = new Date(candidate);
  const final = partsInZone(resolved, timeZone);
  if (Object.keys(wanted).some((key) => wanted[key as keyof ZonedParts] !== final[key as keyof ZonedParts])) {
    throw new Error('That local time does not exist in the selected destination. Choose another time.');
  }
  return resolved.toISOString();
};

const addCalendarDays = (dateKey: string, days: number): string => {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day! + days, 12));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

const formatCalendarKey = (dateKey: string, options: Intl.DateTimeFormatOptions): string => {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Intl.DateTimeFormat('en-AU', { ...options, timeZone: 'UTC' })
    .format(new Date(Date.UTC(year!, month! - 1, day!, 12)));
};

export const createZonedDateOptions = (
  timeZone: string,
  now: Date = new Date(),
): DiscoveryDateOption[] => {
  const today = getZonedDateKey(now, timeZone);
  const tomorrow = addCalendarDays(today, 1);
  return Array.from({ length: DATE_OPTION_COUNT }, (_unused, index) => {
    const dateKey = addCalendarDays(today, index);
    const dayMonth = formatCalendarKey(dateKey, { day: 'numeric', month: 'short' });
    const weekday = formatCalendarKey(dateKey, { weekday: 'short' });
    const full = formatCalendarKey(dateKey, { weekday: 'long', day: 'numeric', month: 'long' });
    return {
      dateKey,
      label: dateKey === today ? `Today ${dayMonth}` : dateKey === tomorrow ? `Tomorrow ${dayMonth}` : `${weekday} ${dayMonth}`,
      accessibilityLabel: dateKey === today ? `Today, ${full}` : dateKey === tomorrow ? `Tomorrow, ${full}` : full,
    };
  });
};

export const getNearestFutureSelection = (
  timeZone: string,
  now: Date = new Date(),
): { dateKey: string; timeKey: string; requestedDateTime: string } => {
  const rounded = new Date(Math.ceil((now.getTime() + 1) / (TIME_INTERVAL_MINUTES * 60_000)) * TIME_INTERVAL_MINUTES * 60_000);
  let dateKey = getZonedDateKey(rounded, timeZone);
  let timeKey = getZonedTimeKey(rounded, timeZone);
  const [hours, minutes] = timeKey.split(':').map(Number);
  const total = hours! * 60 + minutes!;
  if (total < FIRST_TIME_MINUTES) timeKey = '06:00';
  if (total > LAST_TIME_MINUTES) {
    dateKey = addCalendarDays(dateKey, 1);
    timeKey = '06:00';
  }
  return { dateKey, timeKey, requestedDateTime: resolveZonedDateTime(dateKey, timeKey, timeZone) };
};

export const ensureZonedSelectionIsFuture = (
  dateKey: string,
  timeKey: string,
  timeZone: string,
  now: Date = new Date(),
): { dateKey: string; timeKey: string; requestedDateTime: string } => {
  const requestedDateTime = resolveZonedDateTime(dateKey, timeKey, timeZone);
  return Date.parse(requestedDateTime) < now.getTime()
    ? getNearestFutureSelection(timeZone, now)
    : { dateKey, timeKey, requestedDateTime };
};

export const isZonedSelectionBeforeNextSlot = (
  dateKey: string,
  timeKey: string,
  timeZone: string,
  now: Date = new Date(),
): boolean => {
  try {
    return Date.parse(resolveZonedDateTime(dateKey, timeKey, timeZone)) <
      Date.parse(getNearestFutureSelection(timeZone, now).requestedDateTime);
  } catch { return true; }
};

export const formatZonedRequestedDateTime = (
  requestedDateTime: string,
  timeZone: string,
  now: Date = new Date(),
): string => {
  const selected = new Date(requestedDateTime);
  const dateKey = getZonedDateKey(selected, timeZone);
  const option = createZonedDateOptions(timeZone, now).find((item) => item.dateKey === dateKey);
  const dateLabel = option?.label ?? formatCalendarKey(dateKey, { weekday: 'short', day: 'numeric' }).replace(',', '');
  const timeLabel = new Intl.DateTimeFormat('en-AU', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(selected).toUpperCase();
  return `${dateLabel} · ${timeLabel}`;
};
