import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import type { DiscoveryAge } from './types';

const ADULT_ONLY_PLACE_TYPES = new Set([
  'adult_entertainment_store',
  'bar',
  'casino',
  'liquor_store',
  'night_club',
]);

const normalizeProviderClassification = (value: string): string =>
  value.trim().toLowerCase().replace(/[\s-]+/g, '_');

const hasAdultOnlyPlaceClassification = (candidate: DiscoveryCandidate): boolean => {
  if (isEventCandidate(candidate)) return false;
  const classifications = [
    candidate.primaryType,
    candidate.category,
    candidate.subCategory,
    candidate.providerTypeLabel,
    ...(candidate.types ?? []),
  ].filter((value): value is string => Boolean(value));
  return classifications.some((value) =>
    ADULT_ONLY_PLACE_TYPES.has(normalizeProviderClassification(value)));
};

const hasExplicitAdultOnlyEventClassification = (candidate: DiscoveryCandidate): boolean => {
  if (!isEventCandidate(candidate)) return false;
  const classifications = [
    candidate.eventSegment,
    candidate.eventGenre,
    candidate.eventSubGenre,
    ...candidate.tags,
  ].filter((value): value is string => Boolean(value));
  return classifications.some((value) =>
    /(?:^|\s)(?:18|21)\s*\+(?:\s|$)|\badults?\s+only\b/i.test(value));
};

/**
 * Age filtering stays evidence-led: it never infers restrictions from a name or
 * description. Minor selections exclude only provider classifications that are
 * explicitly adult-only; Any and Adults retain the full otherwise-eligible set.
 */
export const isCandidateAgeAppropriate = (
  candidate: DiscoveryCandidate,
  age: DiscoveryAge,
): boolean => {
  if (age === 'any' || age === 'adults') return true;
  return !hasAdultOnlyPlaceClassification(candidate) &&
    !hasExplicitAdultOnlyEventClassification(candidate);
};
