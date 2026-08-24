import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import { eventOverlapsAvailability } from '@/src/features/discovery/eventAvailability';
import { isPlaceOpenAt } from '@/src/features/discovery/placeAvailability';
import { isExplorationSuitable } from '@/src/features/discovery/explorationSuitability';
import {
  assessWhatsOnNowCandidate,
  DEFAULT_WHATS_ON_NOW_CONTROLS,
} from '@/src/features/discovery/whatsOnNow';
import { isEmptySurpriseTemporallyEligible } from '../temporalSuitability';
import type { RecommendationContext } from './types';

export const applyHardFilters = (
  candidates: DiscoveryCandidate[],
  context: RecommendationContext,
): DiscoveryCandidate[] =>
  candidates.filter((place) => {
    const hasValidCoordinates = Number.isFinite(place.latitude) && Number.isFinite(place.longitude);
    const distanceLimit = Math.min(
      context.maximumDistanceKm,
      context.hardMaximumDistanceKm ?? context.maximumDistanceKm,
    );
    const fitsDistance = place.distanceKm !== undefined && place.distanceKm <= distanceLimit;
    const fitsTime = isEventCandidate(place)
      ? eventOverlapsAvailability(
          place,
          context.requestedDateTime,
          context.availableMinutes ?? 360,
          context.timeMode === 'NOW' ? new Date(context.requestedDateTime) : new Date(),
          context.timeMode ?? 'FUTURE',
        )
      : context.availableMinutes === undefined ||
        place.estimatedDurationMinutes === undefined ||
        place.estimatedDurationMinutes <= context.availableMinutes;
    const fitsBudget =
      context.maximumPriceLevel === undefined ||
      (place.priceLevel !== undefined && place.priceLevel <= context.maximumPriceLevel);
    const isRejected =
      context.rejectedPlaceIds.includes(place.id) ||
      (place.providerId !== undefined && context.rejectedPlaceIds.includes(place.providerId));
    const fitsDiscoveryTime = context.timeMode === 'NOW'
      ? assessWhatsOnNowCandidate(
          place,
          new Date(context.requestedDateTime),
          {
            ...DEFAULT_WHATS_ON_NOW_CONTROLS,
            nowWindowMinutes: context.nowWindowMinutes ?? DEFAULT_WHATS_ON_NOW_CONTROLS.nowWindowMinutes,
            minimumRemainingPlaceMinutes: context.discoveryIntent.normalizedQuery
              ? 0
              : DEFAULT_WHATS_ON_NOW_CONTROLS.minimumRemainingPlaceMinutes,
          },
          context.timeZone,
        ).eligible
      : true;
    const fitsFutureOpeningHours = isEventCandidate(place) || context.timeMode !== 'FUTURE'
      ? true
      : Boolean(context.timeZone && isPlaceOpenAt(place, context.requestedDateTime, context.timeZone));
    const fitsTemporalSuitability = context.discoveryIntent.normalizedQuery
      ? true
      : isEmptySurpriseTemporallyEligible(place, context.requestedDateTime, context.timeZone);

    return (
      (!isEventCandidate(place) ? place.businessStatus !== 'CLOSED_PERMANENTLY' : true) &&
      (!context.requireOpenNow || context.timeMode === 'NOW' || isEventCandidate(place) || place.isOpen !== false) &&
      fitsDiscoveryTime &&
      fitsFutureOpeningHours &&
      fitsTemporalSuitability &&
      isExplorationSuitable(place, context.discoveryIntent.normalizedQuery) &&
      hasValidCoordinates &&
      fitsDistance &&
      fitsTime &&
      fitsBudget &&
      !isRejected
    );
  });
