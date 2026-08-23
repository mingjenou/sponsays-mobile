import { SPONTANEOUS_CONFIG } from './weights';
import type { ScoredCandidate } from './types';
import { classifyExperienceFamily, type ExperienceFamily } from '@/src/features/recommendations/experienceFamily';

export const weightedSample = (
  scoredCandidates: ScoredCandidate[],
  random: () => number = Math.random,
): ScoredCandidate | undefined => {
  const pool = [...scoredCandidates]
    .sort((a, b) => b.score - a.score)
    .slice(0, SPONTANEOUS_CONFIG.poolSize);

  if (pool.length === 0) return undefined;

  const weights = pool.map((candidate) =>
    Math.pow(Math.max(candidate.score, 0.01), SPONTANEOUS_CONFIG.scorePower),
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = random() * total;

  for (let index = 0; index < pool.length; index += 1) {
    cursor -= weights[index] ?? 0;
    if (cursor <= 0) return pool[index];
  }

  return pool[0];
};

const familyWeight = (family: ExperienceFamily, recentFamilies: readonly ExperienceFamily[]): number => {
  const recentIndex = [...recentFamilies].reverse().indexOf(family);
  const recencyMultiplier = recentIndex < 0 ? 1 : recentIndex === 0 ? 0 : 0.45 + Math.min(recentIndex, 2) * 0.2;
  return (family === 'EVENT' ? 1.2 : 1) * recencyMultiplier;
};

export const diverseEmptySurpriseSample = (
  scoredCandidates: ScoredCandidate[],
  recentFamilies: readonly ExperienceFamily[] = [],
  random: () => number = Math.random,
): ScoredCandidate | undefined => {
  const grouped = new Map<ExperienceFamily, ScoredCandidate[]>();
  scoredCandidates.forEach((candidate) => {
    const family = classifyExperienceFamily(candidate.place);
    grouped.set(family, [...(grouped.get(family) ?? []), candidate]);
  });
  if (grouped.size === 0) return undefined;

  const families = [...grouped.keys()];
  const weightedFamilies = families.map((family) => ({ family, weight: familyWeight(family, recentFamilies) }));
  const usableFamilies = weightedFamilies.some(({ weight }) => weight > 0)
    ? weightedFamilies.filter(({ weight }) => weight > 0)
    : weightedFamilies.map(({ family }) => ({ family, weight: family === 'EVENT' ? 1.2 : 1 }));
  const totalWeight = usableFamilies.reduce((sum, entry) => sum + entry.weight, 0);
  let cursor = random() * totalWeight;
  let selectedFamily = usableFamilies[usableFamilies.length - 1]!.family;
  for (const entry of usableFamilies) {
    cursor -= entry.weight;
    if (cursor <= 0) {
      selectedFamily = entry.family;
      break;
    }
  }
  return weightedSample(grouped.get(selectedFamily) ?? [], random);
};
