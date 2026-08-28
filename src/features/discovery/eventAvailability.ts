import type { EventAttendanceMode, EventCandidate } from '../../types/place.ts';
import type { DiscoveryTimeMode } from './types.ts';

export type EventAvailabilityExclusionReason =
  | 'CANCELLED'
  | 'EXPIRED'
  | 'INVALID_SCHEDULE'
  | 'ALREADY_STARTED'
  | 'OUTSIDE_WINDOW';

export interface EventAvailabilityAssessment {
  eligible: boolean;
  exclusionReason?: EventAvailabilityExclusionReason;
}

export const isJoinableAttendanceMode = (
  attendanceMode: EventAttendanceMode | undefined,
): boolean => attendanceMode === 'CONTINUOUS' || attendanceMode === 'DROP_IN';

/**
 * The requested datetime is the earliest time the user can start. Scheduled
 * events must start inside their availability window. Only sources that
 * explicitly verify drop-in/continuous attendance may overlap that boundary.
 */
export const assessEventAvailability = (
  event: Pick<EventCandidate, 'startsAt' | 'endsAt' | 'eventStatus' | 'attendanceMode'>,
  requestedDateTime: string,
  availabilityMinutes: number,
  timeMode: DiscoveryTimeMode,
  now: Date = new Date(),
): EventAvailabilityAssessment => {
  if (/cancel/i.test(event.eventStatus ?? '')) {
    return { eligible: false, exclusionReason: 'CANCELLED' };
  }

  const starts = Date.parse(event.startsAt);
  const parsedEnd = event.endsAt ? Date.parse(event.endsAt) : undefined;
  const windowStart = Date.parse(requestedDateTime);
  if (
    !Number.isFinite(starts) ||
    !Number.isFinite(windowStart) ||
    (parsedEnd !== undefined && (!Number.isFinite(parsedEnd) || parsedEnd < starts))
  ) {
    return { eligible: false, exclusionReason: 'INVALID_SCHEDULE' };
  }

  const ends = parsedEnd ?? starts;
  if (ends < now.getTime()) return { eligible: false, exclusionReason: 'EXPIRED' };

  const windowEnd = windowStart + availabilityMinutes * 60_000;
  if (isJoinableAttendanceMode(event.attendanceMode)) {
    return starts <= windowEnd && ends > windowStart
      ? { eligible: true }
      : { eligible: false, exclusionReason: 'OUTSIDE_WINDOW' };
  }

  // UNKNOWN deliberately follows FIXED_START late-entry policy.
  if (starts < windowStart) return { eligible: false, exclusionReason: 'ALREADY_STARTED' };
  return starts <= windowEnd
    ? { eligible: true }
    : { eligible: false, exclusionReason: 'OUTSIDE_WINDOW' };
};

export const eventOverlapsAvailability = (
  event: Pick<EventCandidate, 'startsAt' | 'endsAt' | 'eventStatus' | 'attendanceMode'>,
  requestedDateTime: string,
  availabilityMinutes: number,
  now: Date = new Date(),
  timeMode: DiscoveryTimeMode = 'FUTURE',
): boolean => assessEventAvailability(
  event,
  requestedDateTime,
  availabilityMinutes,
  timeMode,
  now,
).eligible;
