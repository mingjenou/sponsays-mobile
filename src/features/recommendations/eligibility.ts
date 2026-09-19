import type { DiscoveryContext, DiscoveryLocationMode } from '@/src/features/discovery/context';
import { dedupeDiscoveryCandidates } from '@/src/features/discovery/deduplication';
import { assessEventAvailability } from '@/src/features/discovery/eventAvailability';
import { isExplorationSuitable } from '@/src/features/discovery/explorationSuitability';
import { distanceInKm } from '@/src/features/discovery/googlePlaces';
import {
  getPlaceOpeningStatusAt,
  getPlaceRemainingOpenMinutes,
  isTwentyFourHourPlace,
} from '@/src/features/discovery/placeAvailability';
import {
  assessDistanceOnlyArrivalFeasibility,
  type ArrivalFeasibility,
} from '@/src/features/discovery/routeIntelligence';
import { isCandidateAgeAppropriate } from '@/src/features/discovery/ageSuitability';
import type { DiscoveryAge, DiscoveryTimeMode } from '@/src/features/discovery/types';
import { isValidIanaTimeZone } from '@/src/features/discovery/zonedWhen';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import { countExperienceFamilies } from './experienceFamily';
import { classifyExperienceType, type ExperienceType } from './experienceQuality';
import type { RecommendationHistoryEntry } from './recommendationHistory';
import { getCandidateProviderIdentity } from './recommendationHistory';
import {
  getTemporalSuitability,
  type TemporalSuitability,
} from './temporalSuitability';
import type { CompletedExperienceHistoryEntry } from './completedExperiencePolicy';
import { getCompletedExperienceIdentities } from './completedExperiencePolicy';

export type EligibilityReason =
  | 'CLOSED'
  | 'UNKNOWN_OPENING_HOURS'
  | 'EVENT_ALREADY_STARTED'
  | 'EVENT_CANCELLED'
  | 'EXPIRED'
  | 'NON_EXPERIENTIAL'
  | 'TEMPORALLY_UNSUITABLE'
  | 'INSUFFICIENT_REMAINING_TIME'
  | 'OUTSIDE_USER_WINDOW'
  | 'TOO_FAR_FOR_AVAILABLE_TIME'
  | 'ALREADY_SHOWN'
  | 'ALREADY_COMPLETED'
  | 'FILTER_MISMATCH'
  | 'AGE_INAPPROPRIATE'
  | 'OUTSIDE_LOCATION_CONTEXT'
  | 'PROVIDER_UNVERIFIED';

export type EligibilityAvailabilityStatus =
  | 'OPEN'
  | 'SCHEDULED'
  | 'CLOSED'
  | 'UNKNOWN';

export interface EligibilityDecision {
  eligible: boolean;
  reasons: EligibilityReason[];
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  availabilityStatus: EligibilityAvailabilityStatus;
  temporalSuitability?: TemporalSuitability;
  remainingOpenMinutes?: number;
  arrivalFeasibility: ArrivalFeasibility;
  distanceKm?: number;
}

export interface EligibilityContext {
  locationMode: DiscoveryLocationMode;
  searchCenter?: { latitude: number; longitude: number };
  timeZone?: string;
  requestedDateTime: string;
  timeMode: DiscoveryTimeMode;
  availabilityMinutes?: number;
  maximumDistanceKm: number;
  maximumPriceLevel?: number;
  age?: DiscoveryAge;
  query: string;
  rejectedPlaceIds: readonly string[];
  recentRecommendations: readonly RecommendationHistoryEntry[];
  completedExperiences?: readonly CompletedExperienceHistoryEntry[];
  revisitCompletedProviderIdentity?: string;
  evidenceObservedAt?: string;
  now: Date;
  enforceFreshness?: boolean;
}

export interface RejectedCandidate {
  candidate: DiscoveryCandidate;
  decision: EligibilityDecision;
}

export interface EligibleCandidatePoolDiagnostics {
  rawCandidateCount: number;
  normalizedCandidateCount: number;
  uniqueProviderIdCount: number;
  eligibleCandidateCount: number;
  rejectedCandidateCount: number;
  raw24HourCount: number;
  normalized24HourCount: number;
  temporallySuitable24HourCount: number;
  eligible24HourCount: number;
  experienceTypeDistribution: Partial<Record<ExperienceType, number>>;
  experienceFamilyDistribution: ReturnType<typeof countExperienceFamilies>;
  reasonCounts: Partial<Record<EligibilityReason, number>>;
}

export interface EligibleCandidatePool {
  eligibleCandidates: DiscoveryCandidate[];
  rejectedCandidates: RejectedCandidate[];
  decisions: Map<string, EligibilityDecision>;
  diagnostics: EligibleCandidatePoolDiagnostics;
}

export const ELIGIBILITY_EVIDENCE_MAX_AGE_MS = 10 * 60_000;

export const isEligibilityEvidenceStale = (
  evidenceObservedAt: string | null | undefined,
  now: Date = new Date(),
): boolean => {
  const nowTimestamp = now.getTime();
  if (!Number.isFinite(nowTimestamp)) return true;
  if (!evidenceObservedAt) return false;
  const observedAt = Date.parse(evidenceObservedAt);
  return !Number.isFinite(observedAt) ||
    nowTimestamp - observedAt >= ELIGIBILITY_EVIDENCE_MAX_AGE_MS;
};

const MINIMUM_USEFUL_MINUTES: Readonly<Partial<Record<ExperienceType, number>>> = {
  DESSERT_BAKERY: 20,
  CAFE: 20,
  DRINK: 30,
  FOOD: 45,
  CINEMA: 60,
  CULTURE: 60,
  RECREATION: 45,
  ESCAPE_ROOM: 60,
};

export const getMinimumUsefulExperienceMinutes = (
  candidate: DiscoveryCandidate,
): number => isEventCandidate(candidate)
  ? 30
  : MINIMUM_USEFUL_MINUTES[classifyExperienceType(candidate)] ?? 30;

const addReason = (reasons: EligibilityReason[], reason: EligibilityReason): void => {
  if (!reasons.includes(reason)) reasons.push(reason);
};

const candidateDistance = (
  candidate: DiscoveryCandidate,
  context: EligibilityContext,
): number | undefined => context.searchCenter
  ? distanceInKm(
      context.searchCenter.latitude,
      context.searchCenter.longitude,
      candidate.latitude,
      candidate.longitude,
    )
  : candidate.distanceKm;

const eventReason = (
  reason: ReturnType<typeof assessEventAvailability>['exclusionReason'],
): EligibilityReason | undefined => {
  switch (reason) {
    case 'CANCELLED': return 'EVENT_CANCELLED';
    case 'EXPIRED': return 'EXPIRED';
    case 'ALREADY_STARTED': return 'EVENT_ALREADY_STARTED';
    case 'OUTSIDE_WINDOW': return 'OUTSIDE_USER_WINDOW';
    case 'INVALID_SCHEDULE': return 'PROVIDER_UNVERIFIED';
    default: return undefined;
  }
};

const shownProviderIdentities = (
  recent: readonly RecommendationHistoryEntry[],
): Set<string> => new Set(recent.map((entry) => `${entry.provider}:${entry.providerId}`));

export const evaluateCandidateEligibility = (
  candidate: DiscoveryCandidate,
  context: EligibilityContext,
): EligibilityDecision => {
  const reasons: EligibilityReason[] = [];
  const decisionTimestamp = context.now.getTime();
  if (!Number.isFinite(decisionTimestamp)) addReason(reasons, 'PROVIDER_UNVERIFIED');
  const validCoordinates = Number.isFinite(candidate.latitude) && Number.isFinite(candidate.longitude) &&
    candidate.latitude >= -90 && candidate.latitude <= 90 &&
    candidate.longitude >= -180 && candidate.longitude <= 180;
  if (!validCoordinates || !isValidIanaTimeZone(context.timeZone)) addReason(reasons, 'PROVIDER_UNVERIFIED');

  const distanceKm = validCoordinates ? candidateDistance(candidate, context) : undefined;
  if (distanceKm !== undefined && distanceKm > context.maximumDistanceKm) {
    addReason(reasons, 'OUTSIDE_LOCATION_CONTEXT');
  }
  const arrivalFeasibility = assessDistanceOnlyArrivalFeasibility({
    availableMinutes: context.availabilityMinutes,
    distanceKm,
    maximumDistanceKm: context.maximumDistanceKm,
  });
  if (!arrivalFeasibility.feasible) {
    addReason(reasons, distanceKm !== undefined && distanceKm > context.maximumDistanceKm
      ? 'OUTSIDE_LOCATION_CONTEXT'
      : 'TOO_FAR_FOR_AVAILABLE_TIME');
  }

  // Explicit utility intent may pass suitability; empty Surprise remains strict.
  if (!isExplorationSuitable(candidate, context.query)) addReason(reasons, 'NON_EXPERIENTIAL');

  const temporalSuitability = context.timeZone
    ? getTemporalSuitability(candidate, context.requestedDateTime, context.timeZone)
    : undefined;
  if (temporalSuitability?.emptySurpriseEligible === false) {
    addReason(reasons, 'TEMPORALLY_UNSUITABLE');
  }

  let availabilityStatus: EligibilityAvailabilityStatus = 'UNKNOWN';
  let remainingOpenMinutes: number | undefined;
  if (isEventCandidate(candidate)) {
    const assessment = assessEventAvailability(
      candidate,
      context.requestedDateTime,
      context.availabilityMinutes ?? 360,
      context.timeMode,
      context.now,
    );
    availabilityStatus = assessment.eligible ? 'SCHEDULED' : 'CLOSED';
    const reason = eventReason(assessment.exclusionReason);
    if (reason) addReason(reasons, reason);
  } else if (candidate.businessStatus === 'CLOSED_PERMANENTLY') {
    availabilityStatus = 'CLOSED';
    addReason(reasons, 'CLOSED');
  } else if (context.timeMode === 'NOW') {
    if (candidate.isOpen === false) {
      availabilityStatus = 'CLOSED';
      addReason(reasons, 'CLOSED');
    } else if (candidate.isOpen !== true) {
      availabilityStatus = 'UNKNOWN';
      addReason(reasons, 'UNKNOWN_OPENING_HOURS');
    } else {
      availabilityStatus = 'OPEN';
      remainingOpenMinutes = context.timeZone
        ? getPlaceRemainingOpenMinutes(candidate, context.requestedDateTime, context.timeZone)
        : undefined;
      if (remainingOpenMinutes !== undefined &&
        remainingOpenMinutes < getMinimumUsefulExperienceMinutes(candidate)) {
        addReason(reasons, 'INSUFFICIENT_REMAINING_TIME');
      }
    }
  } else if (candidate.provider === 'mock') {
    // The credential-free demo is a curated, explicitly labelled simulation.
    // It must not be used as live evidence or as a location fallback.
    availabilityStatus = candidate.isOpen === true ? 'OPEN' : 'CLOSED';
    if (candidate.isOpen !== true) addReason(reasons, 'CLOSED');
  } else if (context.timeZone) {
    const status = getPlaceOpeningStatusAt(candidate, context.requestedDateTime, context.timeZone);
    availabilityStatus = status;
    if (status === 'CLOSED') addReason(reasons, 'CLOSED');
    if (status === 'UNKNOWN') addReason(reasons, 'UNKNOWN_OPENING_HOURS');
  }

  if (!isEventCandidate(candidate) && context.availabilityMinutes !== undefined &&
    candidate.estimatedDurationMinutes !== undefined &&
    candidate.estimatedDurationMinutes > context.availabilityMinutes) {
    addReason(reasons, 'OUTSIDE_USER_WINDOW');
  }
  if (context.maximumPriceLevel !== undefined &&
    (candidate.priceLevel === undefined || candidate.priceLevel > context.maximumPriceLevel)) {
    addReason(reasons, 'FILTER_MISMATCH');
  }
  if (!isCandidateAgeAppropriate(candidate, context.age ?? 'any')) {
    addReason(reasons, 'AGE_INAPPROPRIATE');
  }

  const rejectedIdentity = context.rejectedPlaceIds.includes(candidate.id) ||
    context.rejectedPlaceIds.includes(candidate.providerId);
  const alreadyShown = shownProviderIdentities(context.recentRecommendations)
    .has(getCandidateProviderIdentity(candidate));
  if (rejectedIdentity || alreadyShown) addReason(reasons, 'ALREADY_SHOWN');
  const providerIdentity = getCandidateProviderIdentity(candidate);
  const alreadyCompleted = getCompletedExperienceIdentities(context.completedExperiences ?? [])
    .has(providerIdentity);
  if (alreadyCompleted && providerIdentity !== context.revisitCompletedProviderIdentity) {
    addReason(reasons, 'ALREADY_COMPLETED');
  }

  if (context.enforceFreshness && context.evidenceObservedAt) {
    if (isEligibilityEvidenceStale(context.evidenceObservedAt, context.now)) {
      addReason(reasons, 'PROVIDER_UNVERIFIED');
    }
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    confidence: reasons.includes('PROVIDER_UNVERIFIED')
      ? 'LOW'
      : arrivalFeasibility.confidence !== 'HIGH' || availabilityStatus === 'UNKNOWN' ||
          (isEventCandidate(candidate) && !candidate.endsAt)
        ? 'MEDIUM'
        : 'HIGH',
    availabilityStatus,
    ...(temporalSuitability ? { temporalSuitability } : {}),
    ...(remainingOpenMinutes !== undefined ? { remainingOpenMinutes } : {}),
    arrivalFeasibility,
    ...(distanceKm !== undefined ? { distanceKm } : {}),
  };
};

export const createEligibilityContextFromDiscovery = (
  discoveryContext: DiscoveryContext,
  options: {
    availabilityMinutes?: number;
    maximumDistanceKm: number;
    maximumPriceLevel?: number;
    rejectedPlaceIds?: readonly string[];
    recentRecommendations?: readonly RecommendationHistoryEntry[];
    completedExperiences?: readonly CompletedExperienceHistoryEntry[];
    revisitCompletedProviderIdentity?: string;
    evidenceObservedAt?: string;
    now?: Date;
    enforceFreshness?: boolean;
  },
): EligibilityContext => ({
  locationMode: discoveryContext.locationMode,
  searchCenter: {
    latitude: discoveryContext.searchCenter.latitude,
    longitude: discoveryContext.searchCenter.longitude,
  },
  timeZone: discoveryContext.timeZone,
  requestedDateTime: discoveryContext.requestedDateTime,
  timeMode: discoveryContext.temporalMode,
  availabilityMinutes: options.availabilityMinutes,
  maximumDistanceKm: options.maximumDistanceKm,
  maximumPriceLevel: options.maximumPriceLevel,
  age: discoveryContext.filters?.age ?? 'any',
  query: discoveryContext.query,
  rejectedPlaceIds: options.rejectedPlaceIds ?? [],
  recentRecommendations: options.recentRecommendations ?? [],
  completedExperiences: options.completedExperiences ?? [],
  revisitCompletedProviderIdentity: options.revisitCompletedProviderIdentity,
  evidenceObservedAt: options.evidenceObservedAt,
  now: new Date((options.now ?? new Date()).getTime()),
  enforceFreshness: options.enforceFreshness,
});

const countTypes = (
  candidates: readonly DiscoveryCandidate[],
): Partial<Record<ExperienceType, number>> => {
  const counts: Partial<Record<ExperienceType, number>> = {};
  candidates.forEach((candidate) => {
    const type = classifyExperienceType(candidate);
    counts[type] = (counts[type] ?? 0) + 1;
  });
  return counts;
};

export const buildEligibleCandidatePool = (
  candidates: readonly DiscoveryCandidate[],
  context: EligibilityContext,
): EligibleCandidatePool => {
  const normalized = dedupeDiscoveryCandidates([...candidates]);
  const decisions = new Map<string, EligibilityDecision>();
  const eligibleCandidates: DiscoveryCandidate[] = [];
  const rejectedCandidates: RejectedCandidate[] = [];
  normalized.forEach((candidate) => {
    const decision = evaluateCandidateEligibility(candidate, context);
    decisions.set(getCandidateProviderIdentity(candidate), decision);
    if (decision.eligible) eligibleCandidates.push(candidate);
    else rejectedCandidates.push({ candidate, decision });
  });

  const is24Hour = (candidate: DiscoveryCandidate): boolean => Boolean(
    context.timeZone && !isEventCandidate(candidate) &&
    isTwentyFourHourPlace(candidate, context.requestedDateTime, context.timeZone),
  );
  const reasonCounts: Partial<Record<EligibilityReason, number>> = {};
  rejectedCandidates.forEach(({ decision }) => decision.reasons.forEach((reason) => {
    reasonCounts[reason] = (reasonCounts[reason] ?? 0) + 1;
  }));
  const normalized24Hour = normalized.filter(is24Hour);
  return {
    eligibleCandidates,
    rejectedCandidates,
    decisions,
    diagnostics: {
      rawCandidateCount: candidates.length,
      normalizedCandidateCount: normalized.length,
      uniqueProviderIdCount: new Set(normalized.map(getCandidateProviderIdentity)).size,
      eligibleCandidateCount: eligibleCandidates.length,
      rejectedCandidateCount: rejectedCandidates.length,
      raw24HourCount: candidates.filter(is24Hour).length,
      normalized24HourCount: normalized24Hour.length,
      temporallySuitable24HourCount: normalized24Hour.filter((candidate) =>
        getTemporalSuitability(candidate, context.requestedDateTime, context.timeZone!).emptySurpriseEligible).length,
      eligible24HourCount: eligibleCandidates.filter(is24Hour).length,
      experienceTypeDistribution: countTypes(eligibleCandidates),
      experienceFamilyDistribution: countExperienceFamilies(eligibleCandidates),
      reasonCounts,
    },
  };
};

export const validateFinalRecommendation = (
  candidate: DiscoveryCandidate,
  context: EligibilityContext,
  now: Date = context.now,
): EligibilityDecision => evaluateCandidateEligibility(candidate, {
  ...context,
  now: new Date(now.getTime()),
  enforceFreshness: true,
});
