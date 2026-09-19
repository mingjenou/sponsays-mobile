import { getVerifiedCandidateTypes } from './candidateAction';
import { classifyExperienceFamily } from './experienceFamily';
import { classifyExperienceType } from './experienceQuality';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';

const normalizeEvidence = (value: string): string => value
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '_')
  .replace(/^_+|_+$/g, '');

const STRUCTURED_OUTDOOR_TYPES = new Set([
  'beach',
  'botanic_garden',
  'botanical_garden',
  'city_park',
  'garden',
  'hiking_area',
  'hiking_trail',
  'national_park',
  'nature_preserve',
  'nature_trail',
  'park',
  'scenic_point',
  'state_park',
  'trail',
  'walking_trail',
  'outdoor',
  'outdoor_event',
  'open_air',
  'festival_ground',
  'sports_field',
]);

const GENERIC_PLACE_TYPES = new Set([
  'establishment',
  'point_of_interest',
  'tourist_attraction',
]);

const FOOD_GUARD_TYPES = new Set([
  'bakery',
  'bar',
  'cafe',
  'coffee_shop',
  'food',
  'meal_takeaway',
  'night_club',
  'restaurant',
]);

const outdoorLabelPattern = /\b(beach|botanic(?:al)? garden|hiking trail|national park|nature trail)\b/i;

const hasFoodEvidence = (types: ReadonlySet<string>): boolean => [...types].some((type) =>
  FOOD_GUARD_TYPES.has(type) || type.endsWith('_restaurant'));

export interface OutdoorNatureEvidence {
  isOutdoorNature: boolean;
  evidence: 'STRUCTURED_TYPE' | 'PROVIDER_LABEL' | 'NORMALIZED_CLASSIFICATION' | 'NAME_SAFETY_FALLBACK' | 'NONE';
  normalizedVerifiedTypes: readonly string[];
}

/**
 * Provider taxonomy is authoritative. The name fallback is deliberately narrow
 * and only protects overnight Empty Surprise when Google supplied generic types.
 */
export const classifyOutdoorNatureEvidence = (
  candidate: DiscoveryCandidate,
): OutdoorNatureEvidence => {
  const normalizedVerifiedTypes = [...getVerifiedCandidateTypes(candidate)].sort();
  const structuredTypes = new Set([
    candidate.primaryType,
    ...(candidate.types ?? []),
    ...candidate.tags,
    candidate.category,
    candidate.subCategory,
    ...(isEventCandidate(candidate)
      ? [candidate.eventSegment, candidate.eventGenre, candidate.eventSubGenre]
      : []),
  ].filter((value): value is string => Boolean(value?.trim())).map(normalizeEvidence));
  const foodEvidence = hasFoodEvidence(structuredTypes);
  if ([...structuredTypes].some((type) => STRUCTURED_OUTDOOR_TYPES.has(type))) {
    return { isOutdoorNature: true, evidence: 'STRUCTURED_TYPE', normalizedVerifiedTypes };
  }

  const providerLabels = [candidate.primaryTypeDisplayName, candidate.providerTypeLabel]
    .filter((value): value is string => Boolean(value?.trim()));
  if (!foodEvidence && providerLabels.some((value) => outdoorLabelPattern.test(value))) {
    return { isOutdoorNature: true, evidence: 'PROVIDER_LABEL', normalizedVerifiedTypes };
  }

  if (!foodEvidence && (
    classifyExperienceType(candidate) === 'OUTDOORS' ||
    classifyExperienceFamily(candidate) === 'OUTDOORS'
  )) {
    return { isOutdoorNature: true, evidence: 'NORMALIZED_CLASSIFICATION', normalizedVerifiedTypes };
  }

  const onlyGenericStructuredTypes = structuredTypes.size === 0 ||
    [...structuredTypes].every((type) => GENERIC_PLACE_TYPES.has(type));
  if (!foodEvidence && onlyGenericStructuredTypes && outdoorLabelPattern.test(candidate.name)) {
    return { isOutdoorNature: true, evidence: 'NAME_SAFETY_FALLBACK', normalizedVerifiedTypes };
  }

  return { isOutdoorNature: false, evidence: 'NONE', normalizedVerifiedTypes };
};
