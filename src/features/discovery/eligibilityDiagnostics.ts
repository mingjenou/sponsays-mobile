import { isEventCandidate, type DiscoveryCandidate, type PlaceCandidate } from '@/src/types/place';
import { assessEventAvailability } from './eventAvailability';
import { isExplorationSuitable, isTransportInfrastructure } from './explorationSuitability';
import { getPlaceOpeningStatusAt, isTwentyFourHourPlace } from './placeAvailability';
import type { DiscoveryTimeMode } from './types';

export type DiscoveryZeroReason =
  | 'ALL_CLOSED'
  | 'UNKNOWN_FUTURE_HOURS'
  | 'EVENTS_ALREADY_STARTED'
  | 'USER_FILTERS'
  | 'NON_EXPERIENTIAL'
  | 'PROVIDER_INCOMPLETE'
  | 'PROVIDER_ERROR';

export interface DiscoveryEligibilityDiagnostics {
  providerRawCount: number;
  providerCandidatesWithHours: number;
  futureOpenEligibleCount: number;
  futureClosedCount: number;
  futureUnknownHoursCount: number;
  eventBeforeStartExcluded: number;
  eventEligibleCount: number;
  nonExperientialCount: number;
  excludedNonExperiential: number;
  excludedTransportInfrastructure: number;
  twentyFourHourEligibleCount: number;
  providerDataIncomplete: boolean;
  providerIssueCode?: 'PROVIDER_DATA_INCOMPLETE';
  zeroReason?: DiscoveryZeroReason;
}

interface DiagnosticInput {
  candidates: readonly DiscoveryCandidate[];
  timeMode: DiscoveryTimeMode;
  requestedDateTime: string;
  timeZone: string;
  availabilityMinutes: number;
  query: string;
  providerHealth: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE' | 'MISCONFIGURED';
  placeProviderHealth?: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE' | 'MISCONFIGURED';
  eligibleCount?: number;
  now?: Date;
}

// A full provider page with universal field absence is strong evidence that an
// older Edge contract is serving the client. A handful of hourless businesses
// is normal and must not be promoted to an outage.
export const FUTURE_HOURS_CONTRACT_SAMPLE_MINIMUM = 10;

export const hasFutureHoursContract = (candidate: PlaceCandidate): boolean =>
  candidate.regularOpeningPeriods !== undefined ||
  candidate.currentOpeningPeriods !== undefined ||
  candidate.currentOpeningSpecialDays !== undefined;

export const createDiscoveryEligibilityDiagnostics = ({
  candidates,
  timeMode,
  requestedDateTime,
  timeZone,
  availabilityMinutes,
  query,
  providerHealth,
  placeProviderHealth = providerHealth,
  eligibleCount,
  now = new Date(),
}: DiagnosticInput): DiscoveryEligibilityDiagnostics => {
  const googlePlaces = candidates.filter(
    (candidate): candidate is PlaceCandidate => !isEventCandidate(candidate) && candidate.provider === 'google_places',
  );
  const providerCandidatesWithHours = googlePlaces.filter(hasFutureHoursContract).length;
  let futureOpenEligibleCount = 0;
  let futureClosedCount = 0;
  let futureUnknownHoursCount = 0;
  let eventBeforeStartExcluded = 0;
  let eventEligibleCount = 0;
  let nonExperientialCount = 0;
  let excludedTransportInfrastructure = 0;
  let twentyFourHourEligibleCount = 0;

  for (const candidate of candidates) {
    if (!isExplorationSuitable(candidate, query)) nonExperientialCount += 1;
    if (!isEventCandidate(candidate) && isTransportInfrastructure(candidate)) {
      excludedTransportInfrastructure += 1;
    }
    if (isEventCandidate(candidate)) {
      const assessment = assessEventAvailability(
        candidate,
        requestedDateTime,
        availabilityMinutes,
        timeMode,
        now,
      );
      if (assessment.eligible) eventEligibleCount += 1;
      if (assessment.exclusionReason === 'ALREADY_STARTED') eventBeforeStartExcluded += 1;
      continue;
    }
    if (timeMode !== 'FUTURE') {
      if (
        candidate.isOpen === true &&
        isExplorationSuitable(candidate, query) &&
        isTwentyFourHourPlace(candidate, requestedDateTime, timeZone)
      ) twentyFourHourEligibleCount += 1;
      continue;
    }
    const status = getPlaceOpeningStatusAt(candidate, requestedDateTime, timeZone);
    if (
      status === 'OPEN' &&
      isExplorationSuitable(candidate, query) &&
      isTwentyFourHourPlace(candidate, requestedDateTime, timeZone)
    ) twentyFourHourEligibleCount += 1;
    if (status === 'OPEN') futureOpenEligibleCount += 1;
    else if (status === 'CLOSED') futureClosedCount += 1;
    else futureUnknownHoursCount += 1;
  }

  const providerDataIncomplete = timeMode === 'FUTURE' &&
    placeProviderHealth === 'HEALTHY' &&
    googlePlaces.length >= FUTURE_HOURS_CONTRACT_SAMPLE_MINIMUM &&
    providerCandidatesWithHours === 0;

  let zeroReason: DiscoveryZeroReason | undefined;
  if ((eligibleCount ?? 0) === 0) {
    if (providerDataIncomplete) zeroReason = 'PROVIDER_INCOMPLETE';
    else if (providerHealth !== 'HEALTHY' && candidates.length === 0) zeroReason = 'PROVIDER_ERROR';
    else if (candidates.length > 0 && nonExperientialCount === candidates.length) zeroReason = 'NON_EXPERIENTIAL';
    else if (
      eventBeforeStartExcluded > 0 &&
      eventBeforeStartExcluded === candidates.filter(isEventCandidate).length &&
      futureOpenEligibleCount === 0
    ) zeroReason = 'EVENTS_ALREADY_STARTED';
    else if (futureClosedCount > 0 && futureUnknownHoursCount === 0 && futureOpenEligibleCount === 0 && eventEligibleCount === 0) {
      zeroReason = 'ALL_CLOSED';
    } else if (futureUnknownHoursCount > 0 && futureOpenEligibleCount === 0 && eventEligibleCount === 0) {
      zeroReason = 'UNKNOWN_FUTURE_HOURS';
    } else zeroReason = 'USER_FILTERS';
  }

  return {
    providerRawCount: candidates.length,
    providerCandidatesWithHours,
    futureOpenEligibleCount,
    futureClosedCount,
    futureUnknownHoursCount,
    eventBeforeStartExcluded,
    eventEligibleCount,
    nonExperientialCount,
    excludedNonExperiential: nonExperientialCount,
    excludedTransportInfrastructure,
    twentyFourHourEligibleCount,
    providerDataIncomplete,
    ...(providerDataIncomplete ? { providerIssueCode: 'PROVIDER_DATA_INCOMPLETE' as const } : {}),
    ...(zeroReason ? { zeroReason } : {}),
  };
};
