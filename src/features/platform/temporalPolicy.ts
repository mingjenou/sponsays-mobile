export const GLOBAL_MVP_WEEK_CONVENTION = {
  id: 'GLOBAL_MVP_SATURDAY_SUNDAY',
  weekendDays: [6, 0] as const,
} as const;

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
