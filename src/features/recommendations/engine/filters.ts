import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import { eventOverlapsAvailability } from '@/src/features/discovery/ticketmaster';
import type { RecommendationContext } from './types';

export const applyHardFilters = (
  candidates: DiscoveryCandidate[],
  context: RecommendationContext,
): DiscoveryCandidate[] =>
  candidates.filter((place) => {
    const hasValidCoordinates = Number.isFinite(place.latitude) && Number.isFinite(place.longitude);
    const fitsDistance = (place.distanceKm ?? Number.POSITIVE_INFINITY) <= context.maximumDistanceKm;
    const fitsTime = isEventCandidate(place)
      ? eventOverlapsAvailability(place, context.requestedDateTime, context.availableMinutes ?? 360)
      : context.availableMinutes === undefined ||
        place.estimatedDurationMinutes === undefined ||
        place.estimatedDurationMinutes <= context.availableMinutes;
    const fitsBudget =
      context.maximumPriceLevel === undefined ||
      (place.priceLevel ?? context.maximumPriceLevel) <= context.maximumPriceLevel;
    const isRejected =
      context.rejectedPlaceIds.includes(place.id) ||
      (place.providerId !== undefined && context.rejectedPlaceIds.includes(place.providerId));

    return (
      (!isEventCandidate(place) ? place.businessStatus !== 'CLOSED_PERMANENTLY' : true) &&
      (!context.requireOpenNow || isEventCandidate(place) || place.isOpen !== false) &&
      hasValidCoordinates &&
      fitsDistance &&
      fitsTime &&
      fitsBudget &&
      !isRejected
    );
  });
