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
  const candidateIdentity = `${candidate.place.provider}:${candidate.place.providerId ?? candidate.place.id}`;
  const venueRepeats = recentCount(
    history.map((entry) => `${entry.provider}:${entry.providerId}`),
    candidateIdentity,
  );
  const currentFamily = classifyExperienceFamily(candidate.place);
  const previousFamily = history.at(-1)?.family;
  const penultimateFamily = history.at(-2)?.family;
  const familyRecencyMultiplier = currentFamily === previousFamily
    ? SPONTANEOUS_CONFIG.familyRepeatPenalty
    : currentFamily === penultimateFamily
      ? Math.sqrt(SPONTANEOUS_CONFIG.familyRepeatPenalty)
      : 1;
  const distanceMultiplier = distanceBand === 'UNKNOWN'
    ? 1
    : repeatMultiplier(distanceRepeats, SPONTANEOUS_CONFIG.distanceBandRepeatPenalty);
  return distanceMultiplier * familyRecencyMultiplier *
    repeatMultiplier(kindRepeats, SPONTANEOUS_CONFIG.kindRepeatPenalty) *
    repeatMultiplier(providerRepeats, SPONTANEOUS_CONFIG.providerRepeatPenalty) *
    repeatMultiplier(experienceTypeRepeats, SPONTANEOUS_CONFIG.experienceTypeRepeatPenalty) *
    repeatMultiplier(venueRepeats, SPONTANEOUS_CONFIG.recentVenueRepeatPenalty) *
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

export const applyRecentExperienceFamilyCooldown = (
  candidates: readonly ScoredCandidate[],
  _history: readonly RecommendationHistoryEntry[],
): ScoredCandidate[] => {
  // Exact venues are excluded by shared eligibility; families remain available
  // with strong recency penalties so small real-world pools can still exhaust cleanly.
  return [...candidates];
};

const boundedShares = (
  rawWeights: readonly number[],
  maximumShare: number,
  minimumShare: number,
): number[] => {
  if (!rawWeights.length) return [];
  const count = rawWeights.length;
  const floor = Math.min(minimumShare, 1 / count);
  const cap = Math.max(maximumShare, 1 / count, floor);
  const positive = rawWeights.map((weight) => Math.max(0.0001, weight));
  const total = positive.reduce((sum, weight) => sum + weight, 0);
  let shares = positive.map((weight) => floor + (1 - floor * count) * weight / total);

  for (let iteration = 0; iteration < count; iteration += 1) {
    const cappedIndexes = shares
      .map((share, index) => share > cap ? index : -1)
      .filter((index) => index >= 0);
    if (!cappedIndexes.length) break;
    const capped = new Set(cappedIndexes);
    const overflow = cappedIndexes.reduce((sum, index) => sum + shares[index]! - cap, 0);
    cappedIndexes.forEach((index) => { shares[index] = cap; });
    const available = shares
      .map((_share, index) => capped.has(index) ? -1 : index)
      .filter((index) => index >= 0);
    if (!available.length || overflow <= 0) break;
    const availableWeight = available.reduce((sum, index) => sum + positive[index]!, 0);
    available.forEach((index) => {
      shares[index] = shares[index]! + overflow * positive[index]! / availableWeight;
    });
  }
  const normalizedTotal = shares.reduce((sum, share) => sum + share, 0);
  return shares.map((share) => share / normalizedTotal);
};

export interface EmptySurpriseSamplingEntry {
  candidate: ScoredCandidate;
  family: ExperienceFamily;
  probability: number;
}

const capCandidateProbabilities = (
  entries: EmptySurpriseSamplingEntry[],
): EmptySurpriseSamplingEntry[] => {
  const cap = SPONTANEOUS_CONFIG.maximumCandidateProbability;
  const minimumAlternatives = Math.ceil(1 / cap);
  if (entries.length < minimumAlternatives) return entries;
  const probabilities = entries.map((entry) => Math.min(cap, entry.probability));
  let remaining = 1 - probabilities.reduce((sum, value) => sum + value, 0);
  for (let iteration = 0; iteration < entries.length && remaining > 0.0000001; iteration += 1) {
    const available = probabilities.map((value, index) => value < cap - 0.0000001 ? index : -1)
      .filter((index) => index >= 0);
    if (!available.length) break;
    const share = remaining / available.length;
    let applied = 0;
    available.forEach((index) => {
      const addition = Math.min(share, cap - probabilities[index]!);
      probabilities[index] = probabilities[index]! + addition;
      applied += addition;
    });
    if (applied <= 0) break;
    remaining -= applied;
  }
  const capped = entries.map((entry, index) => ({ ...entry, probability: probabilities[index] ?? 0 }));
  const familyShares = new Map<ExperienceFamily, number>();
  capped.forEach((entry) => familyShares.set(
    entry.family,
    (familyShares.get(entry.family) ?? 0) + entry.probability,
  ));
  return [...familyShares.values()].every((share) =>
    share <= SPONTANEOUS_CONFIG.maximumFamilyProbabilityShare + 0.0000001)
    ? capped
    : entries;
};

export const getEmptySurpriseSamplingDistribution = (
  scoredCandidates: readonly ScoredCandidate[],
  recentRecommendations: readonly RecommendationHistoryEntry[] = [],
): EmptySurpriseSamplingEntry[] => {
  const familyCooled = applyRecentExperienceFamilyCooldown(scoredCandidates, recentRecommendations);
  const typeCooled = applyRecentExperienceTypeCooldown(familyCooled, recentRecommendations);
  const diversePool = buildDiversePool(typeCooled);
  const grouped = new Map<ExperienceFamily, ScoredCandidate[]>();
  diversePool.forEach((candidate) => {
    const family = classifyExperienceFamily(candidate.place);
    grouped.set(family, [...(grouped.get(family) ?? []), candidate]);
  });
  const families = [...grouped];
  const candidateProbabilityCapApplies = diversePool.length >= Math.ceil(
    1 / SPONTANEOUS_CONFIG.maximumCandidateProbability,
  );
  const familyRawWeights = families.map(([family, candidates]) => {
    const strongest = candidates
      .map((candidate) => Math.pow(
        Math.max(candidate.score, 0.01),
        SPONTANEOUS_CONFIG.emptySurpriseScorePower,
      ) * candidateHistoryMultiplier(candidate, recentRecommendations))
      .sort((left, right) => right - left)
      .slice(0, 2);
    const average = strongest.reduce((sum, weight) => sum + weight, 0) / strongest.length;
    const repeats = recentCount(recentRecommendations.map((entry) => entry.family), family);
    return average * repeatMultiplier(repeats, SPONTANEOUS_CONFIG.familyRepeatPenalty);
  });
  const familyShares = boundedShares(
    familyRawWeights,
    SPONTANEOUS_CONFIG.maximumFamilyProbabilityShare,
    SPONTANEOUS_CONFIG.minimumMeaningfulProbability,
  );

  const entries = families.flatMap(([family, candidates], familyIndex) => {
    const familyShare = familyShares[familyIndex] ?? 0;
    const rawCandidateWeights = candidates.map((candidate) =>
      Math.pow(Math.max(candidate.score, 0.01), SPONTANEOUS_CONFIG.emptySurpriseScorePower) *
      candidateHistoryMultiplier(candidate, recentRecommendations));
    const candidateShares = boundedShares(
      rawCandidateWeights,
      familyShare > 0
        ? candidateProbabilityCapApplies
          ? Math.min(1, SPONTANEOUS_CONFIG.maximumCandidateProbability / familyShare)
          : 1
        : 1,
      familyShare > 0
        ? Math.min(1, SPONTANEOUS_CONFIG.minimumMeaningfulProbability / familyShare)
        : 0,
    );
    return candidates.map((candidate, candidateIndex) => ({
      candidate,
      family,
      probability: familyShare * (candidateShares[candidateIndex] ?? 0),
    }));
  });
  return capCandidateProbabilities(entries);
};

export const diverseEmptySurpriseSample = (
  scoredCandidates: ScoredCandidate[],
  recentRecommendations: readonly RecommendationHistoryEntry[] = [],
  random: () => number = Math.random,
): ScoredCandidate | undefined => {
  const distribution = getEmptySurpriseSamplingDistribution(scoredCandidates, recentRecommendations);
  return sampleWeighted(
    distribution.map((entry) => ({ value: entry.candidate, weight: entry.probability })),
    random,
  );
};
