import { isEventCandidate, type DiscoveryCandidate } from '../../types/place.ts';
import type { DiscoveryFilters, DiscoveryTimeMode } from './types.ts';
import { getNearestFutureSelection } from './zonedWhen.ts';
import { isJoinableAttendanceMode } from './eventAvailability.ts';
import { getPlaceRemainingOpenMinutes } from './placeAvailability.ts';

export interface WhatsOnNowControls {
  nowWindowMinutes: number;
  minimumRemainingEventMinutes: number;
  minimumRemainingPlaceMinutes: number;
}

/** Future Task 4E result controls can replace this single MVP profile. */
export const DEFAULT_WHATS_ON_NOW_CONTROLS: Readonly<WhatsOnNowControls> = Object.freeze({
  nowWindowMinutes: 180,
  minimumRemainingEventMinutes: 30,
  minimumRemainingPlaceMinutes: 30,
});

export type DiscoveryIntentMode = 'EMPTY_SURPRISE' | 'TYPED_INTENT';

export type WhatsOnNowCandidateState = 'OPEN_NOW' | 'CURRENT_EVENT' | 'STARTING_SOON';

export type WhatsOnNowExclusionReason =
  | 'CLOSED'
  | 'UNKNOWN_OPEN_STATUS'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'NEARLY_FINISHED'
  | 'ALREADY_STARTED'
  | 'TOO_LATE'
  | 'INVALID_SCHEDULE';

export interface WhatsOnNowAssessment {
  eligible: boolean;
  state?: WhatsOnNowCandidateState;
  exclusionReason?: WhatsOnNowExclusionReason;
}

export interface WhatsOnNowTrace {
  timeMode: 'NOW';
  intentMode: DiscoveryIntentMode;
  discovery_time_mode: 'NOW';
  discovery_intent_mode: DiscoveryIntentMode;
  nowWindowStart: string;
  nowWindowEnd: string;
  rawCandidateCount: number;
  openNowCandidates: number;
  currentEvents: number;
  startingSoonEvents: number;
  excludedClosed: number;
  excludedUnknownOpen: number;
  excludedExpired: number;
  excludedNearlyFinished: number;
  excludedAlreadyStarted: number;
  excludedTooLate: number;
  excludedInvalidSchedule: number;
  eligibleCount: number;
  selectedCandidateId?: string;
}

export interface DiscoveryAnalyticsDimensions<TTimeMode extends DiscoveryTimeMode = DiscoveryTimeMode> {
  discovery_time_mode: TTimeMode;
  discovery_intent_mode: DiscoveryIntentMode;
}

export const getDiscoveryIntentMode = (query: string): DiscoveryIntentMode =>
  query.trim() ? 'TYPED_INTENT' : 'EMPTY_SURPRISE';

export const getDiscoveryAnalyticsDimensions = <TTimeMode extends DiscoveryTimeMode>(
  timeMode: TTimeMode,
  query: string,
): DiscoveryAnalyticsDimensions<TTimeMode> => ({
  discovery_time_mode: timeMode,
  discovery_intent_mode: getDiscoveryIntentMode(query),
});

export const materializeDiscoveryTime = (
  filters: DiscoveryFilters,
  now: Date = new Date(),
): DiscoveryFilters => {
  if (filters.timeMode === 'FUTURE') return filters;
  const selection = getNearestFutureSelection(filters.location.timeZone, now);
  return {
    ...filters,
    timeMode: 'NOW',
    requestedLocalDate: selection.dateKey,
    requestedLocalTime: selection.timeKey,
    requestedDateTime: now.toISOString(),
  };
};

export const getEffectiveAvailabilityMinutes = (
  timeMode: DiscoveryTimeMode,
  requestedMinutes?: number,
  controls: WhatsOnNowControls = DEFAULT_WHATS_ON_NOW_CONTROLS,
): number | undefined => timeMode === 'NOW'
  ? Math.min(requestedMinutes ?? controls.nowWindowMinutes, controls.nowWindowMinutes)
  : requestedMinutes;

export const getWhatsOnNowWindow = (
  now: Date = new Date(),
  controls: WhatsOnNowControls = DEFAULT_WHATS_ON_NOW_CONTROLS,
) => ({
  startsAt: now.toISOString(),
  endsAt: new Date(now.getTime() + controls.nowWindowMinutes * 60_000).toISOString(),
});

export const assessWhatsOnNowCandidate = (
  candidate: DiscoveryCandidate,
  now: Date = new Date(),
  controls: WhatsOnNowControls = DEFAULT_WHATS_ON_NOW_CONTROLS,
  timeZone?: string,
): WhatsOnNowAssessment => {
  if (!isEventCandidate(candidate)) {
    if (candidate.businessStatus === 'CLOSED_PERMANENTLY' || candidate.isOpen === false) {
      return { eligible: false, exclusionReason: 'CLOSED' };
    }
    if (
      candidate.estimatedDurationMinutes !== undefined &&
      candidate.estimatedDurationMinutes > controls.nowWindowMinutes
    ) {
      return { eligible: false, exclusionReason: 'TOO_LATE' };
    }
    if (candidate.isOpen !== true) return { eligible: false, exclusionReason: 'UNKNOWN_OPEN_STATUS' };
    const remainingOpenMinutes = timeZone
      ? getPlaceRemainingOpenMinutes(candidate, now.toISOString(), timeZone)
      : undefined;
    return remainingOpenMinutes !== undefined &&
      remainingOpenMinutes < controls.minimumRemainingPlaceMinutes
      ? { eligible: false, exclusionReason: 'NEARLY_FINISHED' }
      : { eligible: true, state: 'OPEN_NOW' };
  }

  if (/cancel/i.test(candidate.eventStatus ?? '')) {
    return { eligible: false, exclusionReason: 'CANCELLED' };
  }

  const startsAt = Date.parse(candidate.startsAt);
  const endsAt = candidate.endsAt ? Date.parse(candidate.endsAt) : undefined;
  if (!Number.isFinite(startsAt) || (endsAt !== undefined && !Number.isFinite(endsAt))) {
    return { eligible: false, exclusionReason: 'INVALID_SCHEDULE' };
  }

  const nowMs = now.getTime();
  const windowEnd = nowMs + controls.nowWindowMinutes * 60_000;
  if (endsAt !== undefined && endsAt < nowMs) {
    return { eligible: false, exclusionReason: 'EXPIRED' };
  }
  if (startsAt <= nowMs) {
    if (!isJoinableAttendanceMode(candidate.attendanceMode) && startsAt < nowMs) {
      return { eligible: false, exclusionReason: 'ALREADY_STARTED' };
    }
    if (endsAt === undefined) {
      return { eligible: false, exclusionReason: 'INVALID_SCHEDULE' };
    }
    const remainingMinutes = (endsAt - nowMs) / 60_000;
    return remainingMinutes >= controls.minimumRemainingEventMinutes
      ? { eligible: true, state: 'CURRENT_EVENT' }
      : { eligible: false, exclusionReason: 'NEARLY_FINISHED' };
  }
  return startsAt <= windowEnd
    ? { eligible: true, state: 'STARTING_SOON' }
    : { eligible: false, exclusionReason: 'TOO_LATE' };
};

export const filterWhatsOnNowCandidates = (
  candidates: readonly DiscoveryCandidate[],
  now: Date = new Date(),
  controls: WhatsOnNowControls = DEFAULT_WHATS_ON_NOW_CONTROLS,
  timeZone?: string,
): DiscoveryCandidate[] => candidates.filter(
  (candidate) => assessWhatsOnNowCandidate(candidate, now, controls, timeZone).eligible,
);

export const createWhatsOnNowTrace = (
  candidates: readonly DiscoveryCandidate[],
  query: string,
  now: Date = new Date(),
  selectedCandidateId?: string,
  controls: WhatsOnNowControls = DEFAULT_WHATS_ON_NOW_CONTROLS,
): WhatsOnNowTrace => {
  const assessments = candidates.map((candidate) => assessWhatsOnNowCandidate(candidate, now, controls));
  const countState = (state: WhatsOnNowCandidateState) =>
    assessments.filter((assessment) => assessment.state === state).length;
  const countReason = (reason: WhatsOnNowExclusionReason) =>
    assessments.filter((assessment) => assessment.exclusionReason === reason).length;
  const window = getWhatsOnNowWindow(now, controls);
  const analytics = getDiscoveryAnalyticsDimensions('NOW', query);
  return {
    timeMode: 'NOW',
    intentMode: getDiscoveryIntentMode(query),
    ...analytics,
    nowWindowStart: window.startsAt,
    nowWindowEnd: window.endsAt,
    rawCandidateCount: candidates.length,
    openNowCandidates: countState('OPEN_NOW'),
    currentEvents: countState('CURRENT_EVENT'),
    startingSoonEvents: countState('STARTING_SOON'),
    excludedClosed: countReason('CLOSED') + countReason('CANCELLED'),
    excludedUnknownOpen: countReason('UNKNOWN_OPEN_STATUS'),
    excludedExpired: countReason('EXPIRED'),
    excludedNearlyFinished: countReason('NEARLY_FINISHED'),
    excludedAlreadyStarted: countReason('ALREADY_STARTED'),
    excludedTooLate: countReason('TOO_LATE'),
    excludedInvalidSchedule: countReason('INVALID_SCHEDULE'),
    eligibleCount: assessments.filter((assessment) => assessment.eligible).length,
    ...(selectedCandidateId ? { selectedCandidateId } : {}),
  };
};
