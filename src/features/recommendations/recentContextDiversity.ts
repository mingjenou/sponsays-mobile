import type { DiscoveryContext } from '@/src/features/discovery/context';
import type { RecommendationHistoryEntry } from './recommendationHistory';

export const RECENT_CONTEXT_DIVERSITY_LIMIT = 16;
export const RECENT_CONTEXT_DIVERSITY_TTL_MS = 30 * 60_000;
export const RECENT_SURPRISE_VENUE_LIMIT = 24;

interface RecentContextEntry {
  entries: RecommendationHistoryEntry[];
  updatedAt: number;
}

const recentContextMemory = new Map<string, RecentContextEntry>();
const recentSurpriseVenueMemory = new Map<string, { identities: string[]; updatedAt: number }>();

const normalizeQuery = (value: string): string =>
  value.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Builds a privacy-conscious intent key. NOW deliberately omits the materialized
 * timestamp, and current-location keys never contain precise coordinates.
 */
export const buildRecentDiversityContextKey = (
  authIdentity: string | null,
  context: DiscoveryContext,
): string => {
  const filters = context.filters;
  return JSON.stringify({
    authScope: authIdentity ?? 'demo',
    locationMode: context.locationMode,
    locationIdentity: context.locationMode === 'DESTINATION'
      ? context.placeId ?? context.locationLabel
      : `${context.locationMode}:${context.timeZone}`,
    query: normalizeQuery(context.query),
    timeMode: context.temporalMode,
    futureWhen: context.temporalMode === 'FUTURE' && filters
      ? `${filters.requestedLocalDate}:${filters.requestedLocalTime}`
      : null,
    budget: filters?.budget ?? null,
    who: filters?.partySize ?? null,
    age: filters?.age ?? 'any',
    availableFor: filters?.availability ?? null,
  });
};

const pruneExpired = (now: number): void => {
  recentContextMemory.forEach((value, key) => {
    if (now - value.updatedAt >= RECENT_CONTEXT_DIVERSITY_TTL_MS) {
      recentContextMemory.delete(key);
    }
  });
  recentSurpriseVenueMemory.forEach((value, key) => {
    if (now - value.updatedAt >= RECENT_CONTEXT_DIVERSITY_TTL_MS) {
      recentSurpriseVenueMemory.delete(key);
    }
  });
};

export const getRecentSurpriseVenueIdentities = (
  key: string,
  now: Date = new Date(),
): string[] => {
  const nowMs = now.getTime();
  pruneExpired(nowMs);
  return [...(recentSurpriseVenueMemory.get(key)?.identities ?? [])];
};

export const rememberRecentSurpriseVenueIdentity = (
  key: string,
  identity: string,
  now: Date = new Date(),
): void => {
  const nowMs = now.getTime();
  pruneExpired(nowMs);
  const current = recentSurpriseVenueMemory.get(key)?.identities ?? [];
  recentSurpriseVenueMemory.set(key, {
    identities: [...current.filter((value) => value !== identity), identity]
      .slice(-RECENT_SURPRISE_VENUE_LIMIT),
    updatedAt: nowMs,
  });
};

export const excludeRecentSurpriseVenues = <T extends { provider: string; providerId: string }>(
  candidates: readonly T[],
  identities: readonly string[],
): T[] => {
  const excluded = new Set(identities);
  return candidates.filter((candidate) => !excluded.has(`${candidate.provider}:${candidate.providerId}`));
};

export const getRecentContextDiversityHistory = (
  key: string,
  now: Date = new Date(),
): RecommendationHistoryEntry[] => {
  const nowMs = now.getTime();
  pruneExpired(nowMs);
  return [...(recentContextMemory.get(key)?.entries ?? [])];
};

export const rememberRecentContextRecommendation = (
  key: string,
  entry: RecommendationHistoryEntry,
  now: Date = new Date(),
): void => {
  const nowMs = now.getTime();
  pruneExpired(nowMs);
  const current = recentContextMemory.get(key)?.entries ?? [];
  recentContextMemory.set(key, {
    entries: [...current, entry].slice(-RECENT_CONTEXT_DIVERSITY_LIMIT),
    updatedAt: nowMs,
  });
};

/** Test-only reset for deterministic module-level memory coverage. */
export const clearRecentContextDiversityHistory = (): void => {
  recentContextMemory.clear();
  recentSurpriseVenueMemory.clear();
};
