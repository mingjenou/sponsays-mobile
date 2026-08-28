import { SPONTANEOUS_CONFIG } from './engine/weights';
import type { DiscoveryTimeMode } from '@/src/features/discovery/types';

export type DistanceBand = 'NEAR' | 'LOCAL' | 'FURTHER' | 'ADVENTURE' | 'UNKNOWN';

const PRACTICAL_INTENT = /\b(coffee|cafe|café|breakfast|lunch|dinner|food|eat|restaurant|bar|pub|drink)\b/;
const ADVENTURE_INTENT = /\b(hike|hiking|trail|walk|walking|nature|outdoor|outdoors|adventure)\b/;

export const getDoSearchRadiusMeters = (query: string): number => {
  const normalized = query.trim().toLowerCase();
  // One bounded radius request avoids multiplying the existing provider call fan-out.
  if (!normalized) return SPONTANEOUS_CONFIG.spontaneousSearchRadiusMeters;
  if (ADVENTURE_INTENT.test(normalized)) return SPONTANEOUS_CONFIG.adventureSearchRadiusMeters;
  if (PRACTICAL_INTENT.test(normalized)) return SPONTANEOUS_CONFIG.extendedSearchRadiusMeters;
  return SPONTANEOUS_CONFIG.typedIntentSearchRadiusMeters;
};

/**
 * Future availability removes unknown/closed venues aggressively. Search the
 * existing bounded spontaneous radius up front instead of adding retry calls.
 */
export const getDoProviderSearchRadiusMeters = (
  query: string,
  timeMode: DiscoveryTimeMode,
): number => timeMode === 'FUTURE'
  ? Math.max(getDoSearchRadiusMeters(query), SPONTANEOUS_CONFIG.spontaneousSearchRadiusMeters)
  : getDoSearchRadiusMeters(query);

export const getDistanceScoreWeight = (query: string): number => {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return SPONTANEOUS_CONFIG.emptySurpriseDistanceWeight;
  if (ADVENTURE_INTENT.test(normalized)) return SPONTANEOUS_CONFIG.adventureIntentDistanceWeight;
  if (PRACTICAL_INTENT.test(normalized)) return SPONTANEOUS_CONFIG.practicalIntentDistanceWeight;
  return SPONTANEOUS_CONFIG.typedIntentDistanceWeight;
};

export const classifyDistanceBand = (distanceKm?: number): DistanceBand => {
  if (distanceKm === undefined || !Number.isFinite(distanceKm) || distanceKm < 0) return 'UNKNOWN';
  if (distanceKm <= SPONTANEOUS_CONFIG.nearDistanceBandMaxKm) return 'NEAR';
  if (distanceKm <= SPONTANEOUS_CONFIG.localDistanceBandMaxKm) return 'LOCAL';
  if (distanceKm <= SPONTANEOUS_CONFIG.extendedDistanceBandMaxKm) return 'FURTHER';
  return 'ADVENTURE';
};

export const DISTANCE_BANDS: readonly DistanceBand[] = ['NEAR', 'LOCAL', 'FURTHER', 'ADVENTURE', 'UNKNOWN'];
