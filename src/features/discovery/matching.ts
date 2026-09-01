import type { PlaceCandidate } from '@/src/types/place';
import {
  DISCOVERY_CONCEPT_RULES,
  getPositiveDiscoveryQueryTerms,
  includesDiscoveryPhrase,
  isBroadDiscoveryQuery,
  isNegatedDiscoveryPhrase,
  normalizeDiscoveryText,
  type DiscoveryConcept,
} from './taxonomy';
import type { DiscoveryIntent } from './types';

export interface DiscoveryIntentMatch {
  score: number;
  matchedConcepts: DiscoveryConcept[];
  matchedTerms: string[];
  excludedConcepts: DiscoveryConcept[];
}

export const getDiscoveryCandidateTerms = (intent: DiscoveryIntent): string[] => {
  if (!intent.normalizedQuery) return [];

  return Array.from(
    new Set(
      DISCOVERY_CONCEPT_RULES.flatMap((rule) =>
        rule.queryPatterns.some(
          (pattern) =>
            includesDiscoveryPhrase(intent.normalizedQuery, pattern) &&
            !isNegatedDiscoveryPhrase(intent.normalizedQuery, pattern),
        )
          ? rule.candidateTerms
          : [],
      ),
    ),
  );
};

const candidateTextFor = (candidate: PlaceCandidate): string =>
  normalizeDiscoveryText([candidate.name, candidate.category, ...candidate.tags].join(' '));

const meaningfulTermsFor = (value: string): string[] =>
  getPositiveDiscoveryQueryTerms(normalizeDiscoveryText(value));

const getMatchedConcepts = (
  candidateText: string,
  intent: DiscoveryIntent,
): DiscoveryConcept[] =>
  DISCOVERY_CONCEPT_RULES.filter(
    (rule) =>
      rule.queryPatterns.some(
        (pattern) =>
          includesDiscoveryPhrase(intent.normalizedQuery, pattern) &&
          !isNegatedDiscoveryPhrase(intent.normalizedQuery, pattern),
      ) && rule.candidateTerms.some((term) => includesDiscoveryPhrase(candidateText, term)),
  ).map((rule) => rule.concept);

const getExcludedConcepts = (
  candidateText: string,
  intent: DiscoveryIntent,
): DiscoveryConcept[] =>
  DISCOVERY_CONCEPT_RULES.filter(
    (rule) =>
      rule.queryPatterns.some((pattern) => isNegatedDiscoveryPhrase(intent.normalizedQuery, pattern)) &&
      rule.candidateTerms.some((term) => includesDiscoveryPhrase(candidateText, term)),
  ).map((rule) => rule.concept);

export const analyzeDiscoveryIntentMatch = (
  candidate: PlaceCandidate,
  intent: DiscoveryIntent,
): DiscoveryIntentMatch => {
  if (!intent.normalizedQuery) {
    return { score: 0, matchedConcepts: [], matchedTerms: [], excludedConcepts: [] };
  }

  const candidateText = candidateTextFor(candidate);
  const matchedConcepts = getMatchedConcepts(candidateText, intent);
  const excludedConcepts = getExcludedConcepts(candidateText, intent);
  const queryTerms = getPositiveDiscoveryQueryTerms(intent.normalizedQuery);
  const matchedTerms = queryTerms.filter((term) => includesDiscoveryPhrase(candidateText, term));
  const conceptCount = DISCOVERY_CONCEPT_RULES.filter((rule) =>
    rule.queryPatterns.some(
      (pattern) =>
        includesDiscoveryPhrase(intent.normalizedQuery, pattern) &&
        !isNegatedDiscoveryPhrase(intent.normalizedQuery, pattern),
    ),
  ).length;
  const conceptScore = conceptCount === 0 ? 0 : matchedConcepts.length / conceptCount;
  const lexicalScore = queryTerms.length === 0 ? 0 : matchedTerms.length / queryTerms.length;
  const candidateNameTerms = meaningfulTermsFor(candidate.name);
  const candidateCategoryTerms = meaningfulTermsFor(candidate.category);
  const querySignature = queryTerms.join(' ');
  const hasExactPlaceEvidence =
    querySignature.length > 0 && querySignature === candidateNameTerms.join(' ');
  const hasCategoryEvidence =
    querySignature.length > 0 && querySignature === candidateCategoryTerms.join(' ');
  const hasCompleteLexicalEvidence =
    queryTerms.length >= 2 && matchedTerms.length === queryTerms.length;
  const hasMeaningfulEvidence =
    matchedConcepts.length > 0 ||
    hasExactPlaceEvidence ||
    hasCategoryEvidence ||
    hasCompleteLexicalEvidence;
  const score = hasMeaningfulEvidence
    ? Math.min(1, conceptScore * 0.8 + lexicalScore * 0.2)
    : 0;

  return { score, matchedConcepts, matchedTerms, excludedConcepts };
};

export const matchDiscoveryIntent = (
  candidate: PlaceCandidate,
  intent: DiscoveryIntent,
): number => {
  return analyzeDiscoveryIntentMatch(candidate, intent).score;
};

export const isExcludedByDiscoveryIntent = (
  candidate: PlaceCandidate,
  intent: DiscoveryIntent,
): boolean => analyzeDiscoveryIntentMatch(candidate, intent).excludedConcepts.length > 0;

export const preferDiscoveryIntentMatches = (
  candidates: PlaceCandidate[],
  intent: DiscoveryIntent,
): PlaceCandidate[] => {
  const meaningfulQuerySignature = meaningfulTermsFor(intent.normalizedQuery).join(' ');
  const exactNameMatches = candidates.filter((candidate) => {
    const normalizedCandidateName = normalizeDiscoveryText(candidate.name);
    return normalizedCandidateName === intent.normalizedQuery ||
      (meaningfulQuerySignature.length > 0 &&
        meaningfulQuerySignature === meaningfulTermsFor(normalizedCandidateName).join(' '));
  });
  if (exactNameMatches.length > 0) return exactNameMatches;

  const matchedCandidates = candidates.filter(
    (candidate) => matchDiscoveryIntent(candidate, intent) > 0,
  );
  if (!intent.normalizedQuery || isBroadDiscoveryQuery(intent.normalizedQuery)) {
    return candidates;
  }
  const hasOnlyNegatedConcepts =
    getDiscoveryCandidateTerms(intent).length === 0 &&
    DISCOVERY_CONCEPT_RULES.some((rule) =>
      rule.queryPatterns.some((pattern) => isNegatedDiscoveryPhrase(intent.normalizedQuery, pattern)),
    );
  if (hasOnlyNegatedConcepts) return candidates;
  return matchedCandidates;
};
