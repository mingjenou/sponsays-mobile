import type { DiscoveryCandidate, DiscoveryCandidateKind } from '@/src/types/place';
import { getCandidateProviderIdentity } from './recommendationHistory';

export interface CompletedExperienceHistoryEntry {
  readonly provider: string;
  readonly providerId: string;
  readonly candidateKind: DiscoveryCandidateKind;
  readonly completedAt: string;
}

export const COMPLETED_REVISIT_FREQUENCY = 10;

export const getCompletedExperienceIdentity = (
  entry: Pick<CompletedExperienceHistoryEntry, 'provider' | 'providerId'>,
): string => `${entry.provider}:${entry.providerId}`;

export const getCompletedExperienceIdentities = (
  entries: readonly CompletedExperienceHistoryEntry[],
): ReadonlySet<string> => new Set(entries.map(getCompletedExperienceIdentity));

const stableHash = (value: string): number => {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
};

/**
 * Revisit permission is deterministic for a user, locality and date. It opens
 * one exact completed identity on roughly one in ten context-days; it never
 * bypasses any other eligibility, safety or finalist-validation rule.
 */
export const selectOccasionalRevisitIdentity = (
  entries: readonly CompletedExperienceHistoryEntry[],
  contextSeed: string,
): string | undefined => {
  if (entries.length === 0) return undefined;
  const hash = stableHash(contextSeed);
  if (hash % COMPLETED_REVISIT_FREQUENCY !== 0) return undefined;
  const unique = [...getCompletedExperienceIdentities(entries)].sort();
  return unique[Math.floor(hash / COMPLETED_REVISIT_FREQUENCY) % unique.length];
};

export const isPreviouslyCompletedCandidate = (
  candidate: DiscoveryCandidate,
  entries: readonly CompletedExperienceHistoryEntry[],
): boolean => getCompletedExperienceIdentities(entries).has(getCandidateProviderIdentity(candidate));
