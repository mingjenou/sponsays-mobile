export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface WeekConvention {
  readonly id: string;
  readonly weekendDays: readonly Weekday[];
}

const isWeekday = (value: number): value is Weekday => Number.isInteger(value) && value >= 0 && value <= 6;

/** Creates an immutable, non-empty convention with validated and deduplicated weekday values. */
export const createWeekConvention = (
  id: string,
  weekendDays: readonly number[],
): WeekConvention => {
  const normalizedId = id.trim();
  if (!normalizedId) throw new Error('Week convention ID is required.');
  if (!weekendDays.every(isWeekday)) throw new Error('Weekend days must be integers from 0 through 6.');
  const deduplicated = [...new Set(weekendDays)] as Weekday[];
  if (!deduplicated.length) throw new Error('At least one weekend day is required.');
  return Object.freeze({ id: normalizedId, weekendDays: Object.freeze(deduplicated) });
};

export const GLOBAL_MVP_WEEK_CONVENTION = createWeekConvention(
  'GLOBAL_MVP_SATURDAY_SUNDAY',
  [6, 0],
) as WeekConvention & { readonly weekendDays: readonly [6, 0] };

export const GLOBAL_MVP_TEMPORAL_QUERY_DEFAULTS = {
  id: 'GLOBAL_MVP_ENGLISH_TEMPORAL_DEFAULTS',
  tonight: { startTime: '18:00', endTime: '23:59' },
  afternoon: { startTime: '12:00', endTime: '17:59' },
  afterDinner: { startTime: '20:00', endTime: '23:59' },
  beforeTenPm: { endTime: '22:00' },
  fullDay: { startTime: '00:00', endTime: '23:59' },
} as const;

/** Existing decision bands, explicitly named as replaceable global MVP defaults. */
export const GLOBAL_MVP_TEMPORAL_TIME_BANDS = {
  OVERNIGHT: { startMinutes: 0, endMinutes: 4 * 60 },
  EARLY_MORNING: { startMinutes: 4 * 60, endMinutes: 7 * 60 },
  DAY: { startMinutes: 7 * 60, endMinutes: 17 * 60 },
  EVENING: { startMinutes: 17 * 60, endMinutes: 22 * 60 },
  LATE_NIGHT: { startMinutes: 22 * 60, endMinutes: 24 * 60 },
} as const;
