import { classifyDistanceBand } from '@/src/features/recommendations/distanceStrategy';
import { classifyExperienceFamily, type ExperienceFamily } from '@/src/features/recommendations/experienceFamily';
import type { RecommendationHistoryEntry } from '@/src/features/recommendations/recommendationHistory';
import { isEventCandidate, type DiscoveryCandidateKind } from '@/src/types/place';
import { SPONTANEOUS_CONFIG } from './weights';
import { classifyExperienceType } from '../experienceQuality';
import type { ScoredCandidate } from './types';

interface WeightedValue<T> {
  value: T;
  weight: number;
}

const sampleWeighted = <T>(
  values: readonly WeightedValue<T>[],
  random: () => number,
): T | undefined => {
  if (!values.length) return undefined;
  const total = values.reduce((sum, entry) => sum + Math.max(0, entry.weight), 0);
  if (total <= 0) return values[0]?.value;
  let cursor = random() * total;
  for (const entry of values) {
    cursor -= Math.max(0, entry.weight);
    if (cursor <= 0) return entry.value;
  }
  return values[values.length - 1]?.value;
};

const sampleCandidates = (
  scoredCandidates: readonly ScoredCandidate[],
  poolSize: number,
  scorePower: number,
  random: () => number,
  weightMultiplier: (candidate: ScoredCandidate) => number = () => 1,
): ScoredCandidate | undefined => {
  const pool = [...scoredCandidates]
    .sort((left, right) => right.score - left.score)
    .slice(0, poolSize);
  return sampleWeighted(
    pool.map((candidate) => ({
      value: candidate,
      weight: Math.pow(Math.max(candidate.score, 0.01), scorePower) * weightMultiplier(candidate),
    })),
    random,
  );
};

export const weightedSample = (
  scoredCandidates: ScoredCandidate[],
  random: () => number = Math.random,
): ScoredCandidate | undefined => sampleCandidates(
  scoredCandidates,
  SPONTANEOUS_CONFIG.typedIntentPoolSize,
  SPONTANEOUS_CONFIG.typedIntentScorePower,
  random,
);

const recentCount = <T>(values: readonly T[], value: T): number =>
  values.slice(-3).filter((current) => current === value).length;

const repeatMultiplier = (count: number, penalty: number): number =>
  count === 0 ? 1 : Math.pow(penalty, Math.min(count, 2));

const candidateKind = (candidate: ScoredCandidate): DiscoveryCandidateKind =>
  isEventCandidate(candidate.place) ? 'EVENT' : candidate.place.kind ?? 'PLACE';

const candidateHistoryMultiplier = (
  candidate: ScoredCandidate,
  history: readonly RecommendationHistoryEntry[],
): number => {
  const distanceBand = classifyDistanceBand(candidate.place.distanceKm);
  const kind = candidateKind(candidate);
  const distanceRepeats = recentCount(history.map((entry) => entry.distanceBand), distanceBand);
  const kindRepeats = recentCount(history.map((entry) => entry.candidateKind), kind);
  const providerRepeats = recentCount(history.map((entry) => entry.provider), candidate.place.provider);
  const experienceTypeRepeats = recentCount(
    history.map((entry) => entry.experienceType),
    classifyExperienceType(candidate.place),
  );
  const distanceMultiplier = distanceBand === 'UNKNOWN'
    ? 1
    : repeatMultiplier(distanceRepeats, SPONTANEOUS_CONFIG.distanceBandRepeatPenalty);
  return distanceMultiplier *
    repeatMultiplier(kindRepeats, SPONTANEOUS_CONFIG.kindRepeatPenalty) *
    repeatMultiplier(providerRepeats, SPONTANEOUS_CONFIG.providerRepeatPenalty) *
    repeatMultiplier(experienceTypeRepeats, SPONTANEOUS_CONFIG.experienceTypeRepeatPenalty) *
    (isEventCandidate(candidate.place)
      ? 1 + candidate.place.opportunityScarcity * SPONTANEOUS_CONFIG.eventScarcityBoost
      : 1);
};

const buildDiversePool = (
  candidates: readonly ScoredCandidate[],
): ScoredCandidate[] => {
  const grouped = new Map<ExperienceFamily, ScoredCandidate[]>();
  candidates.forEach((candidate) => {
    const family = classifyExperienceFamily(candidate.place);
    grouped.set(family, [...(grouped.get(family) ?? []), candidate]);
  });
  grouped.forEach((values, family) => {
    grouped.set(family, values.sort((left, right) => right.score - left.score));
  });

  const pool: ScoredCandidate[] = [];
  let familyIndex = 0;
  while (pool.length < SPONTANEOUS_CONFIG.emptySurprisePoolSize) {
    let added = false;
    for (const values of grouped.values()) {
      const candidate = values[familyIndex];
      if (candidate) {
        pool.push(candidate);
        added = true;
        if (pool.length >= SPONTANEOUS_CONFIG.emptySurprisePoolSize) break;
      }
    }
    if (!added) break;
    familyIndex += 1;
  }
  return pool;
};

export const applyRecentExperienceTypeCooldown = (
  candidates: readonly ScoredCandidate[],
  history: readonly RecommendationHistoryEntry[],
): ScoredCandidate[] => {
  if (candidates.length < 2 || history.length === 0) return [...candidates];
  const recentTypes = [...new Set(history.slice(-2).map((entry) => entry.experienceType))];
  const outsideTwoResultCooldown = candidates.filter((candidate) =>
    !recentTypes.includes(classifyExperienceType(candidate.place)));
  if (outsideTwoResultCooldown.length > 0) return outsideTwoResultCooldown;

  const immediatelyPreviousType = history.at(-1)?.experienceType;
  const outsideImmediateCooldown = candidates.filter((candidate) =>
    classifyExperienceType(candidate.place) !== immediatelyPreviousType);
  return outsideImmediateCooldown.length > 0 ? outsideImmediateCooldown : [...candidates];
};

const familyWeight = (
  family: ExperienceFamily,
  candidates: readonly ScoredCandidate[],
  history: readonly RecommendationHistoryEntry[],
): number => {
  const familyRepeats = recentCount(history.map((entry) => entry.family), family);
  const familyPenalty = repeatMultiplier(familyRepeats, SPONTANEOUS_CONFIG.familyRepeatPenalty);
  const strongestCandidate = Math.max(...candidates.map((candidate) =>
    Math.pow(Math.max(candidate.score, 0.01), SPONTANEOUS_CONFIG.emptySurpriseScorePower) *
    candidateHistoryMultiplier(candidate, history)));
  return familyPenalty * strongestCandidate;
};

export const diverseEmptySurpriseSample = (
  scoredCandidates: ScoredCandidate[],
  recentRecommendations: readonly RecommendationHistoryEntry[] = [],
  random: () => number = Math.random,
): ScoredCandidate | undefined => {
  const cooledCandidates = applyRecentExperienceTypeCooldown(scoredCandidates, recentRecommendations);
  const diversePool = buildDiversePool(cooledCandidates);
  const grouped = new Map<ExperienceFamily, ScoredCandidate[]>();
  diversePool.forEach((candidate) => {
    const family = classifyExperienceFamily(candidate.place);
    grouped.set(family, [...(grouped.get(family) ?? []), candidate]);
  });
  const selectedFamily = sampleWeighted(
    [...grouped].map(([family, candidates]) => ({
      value: family,
      weight: familyWeight(family, candidates, recentRecommendations),
    })),
    random,
  );
  if (!selectedFamily) return undefined;
  return sampleCandidates(
    grouped.get(selectedFamily) ?? [],
    SPONTANEOUS_CONFIG.emptySurprisePoolSize,
    SPONTANEOUS_CONFIG.emptySurpriseScorePower,
    random,
    (candidate) => candidateHistoryMultiplier(candidate, recentRecommendations),
  );
};
