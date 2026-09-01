import type { PlaceCandidate } from '@/src/types/place';
import { isExcludedByDiscoveryIntent } from '@/src/features/discovery/matching';
import type {
  CandidateExclusionReason,
  RecommendationContext,
} from './types';

export interface CandidateEligibilityReport {
  eligible: PlaceCandidate[];
  excludedCandidateCounts: Record<CandidateExclusionReason, number>;
}

const EXCLUSION_REASONS: CandidateExclusionReason[] = [
  'closed',
  'distance',
  'duration',
  'intent_exclusion',
  'invalid_coordinates',
  'price',
  'rejected',
];

const emptyExclusionCounts = (): Record<CandidateExclusionReason, number> =>
  Object.fromEntries(EXCLUSION_REASONS.map((reason) => [reason, 0])) as Record<
    CandidateExclusionReason,
    number
  >;

const getExclusionReason = (
  place: PlaceCandidate,
  context: RecommendationContext,
): CandidateExclusionReason | undefined => {
  if (
    !Number.isFinite(place.latitude) ||
    place.latitude < -90 ||
    place.latitude > 90 ||
    !Number.isFinite(place.longitude) ||
    place.longitude < -180 ||
    place.longitude > 180
  ) {
    return 'invalid_coordinates';
  }
  if (place.isOpen !== true) return 'closed';
  if (!Number.isFinite(place.distanceKm) || place.distanceKm! > context.maximumDistanceKm) {
    return 'distance';
  }
  if (
    !Number.isFinite(place.estimatedDurationMinutes) ||
    place.estimatedDurationMinutes! > context.availableMinutes
  ) {
    return 'duration';
  }
  if (
    context.maximumPriceLevel !== undefined &&
    (!Number.isFinite(place.priceLevel) || place.priceLevel! > context.maximumPriceLevel)
  ) {
    return 'price';
  }
  if (context.rejectedPlaceIds.includes(place.id)) return 'rejected';
  if (isExcludedByDiscoveryIntent(place, context.discoveryIntent)) return 'intent_exclusion';
  return undefined;
};

export const evaluateCandidateEligibility = (
  candidates: PlaceCandidate[],
  context: RecommendationContext,
): CandidateEligibilityReport => {
  const excludedCandidateCounts = emptyExclusionCounts();
  const eligible = candidates.filter((place) => {
    const reason = getExclusionReason(place, context);
    if (!reason) return true;
    excludedCandidateCounts[reason] += 1;
    return false;
  });

  return { eligible, excludedCandidateCounts };
};

export const applyHardFilters = (
  candidates: PlaceCandidate[],
  context: RecommendationContext,
): PlaceCandidate[] => evaluateCandidateEligibility(candidates, context).eligible;
