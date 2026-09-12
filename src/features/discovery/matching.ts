import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import type { DiscoveryIntent } from './types';

interface KeywordRule {
  patterns: string[];
  candidateTerms: string[];
}

const KEYWORD_RULES: KeywordRule[] = [
  {
    patterns: ['hike', 'hiking', 'walk', 'walking', 'nature', 'outdoor', 'outdoors'],
    candidateTerms: ['outdoors', 'walking', 'adventure', 'walk'],
  },
  {
    patterns: ['vegetarian', 'veggie'],
    candidateTerms: ['vegetarian'],
  },
  {
    patterns: ['food', 'eat', 'dinner', 'lunch'],
    candidateTerms: ['food', 'food & drinks'],
  },
  {
    patterns: ['live music', 'music', 'concert', 'gig'],
    candidateTerms: ['live music', 'music', 'concert', 'nightlife', 'entertainment', 'culture'],
  },
  {
    patterns: ['coffee', 'cafe', 'café', 'bakery', 'bakeries', 'pastry', 'pastries'],
    candidateTerms: ['coffee', 'cafe', 'bakery'],
  },
  {
    patterns: ['bar', 'bars', 'drink', 'drinks', 'pub'],
    candidateTerms: ['bar', 'pub', 'nightlife', 'drink'],
  },
  {
    patterns: ['museum', 'museums'],
    candidateTerms: ['museum', 'gallery', 'culture'],
  },
  {
    patterns: ['art', 'exhibition', 'gallery'],
    candidateTerms: ['culture', 'gallery'],
  },
  {
    patterns: ['free'],
    candidateTerms: ['free'],
  },
  {
    patterns: ['unusual', 'hidden', 'surprise'],
    candidateTerms: ['hidden gems', 'hidden gem'],
  },
];

const includesPhrase = (query: string, pattern: string): boolean =>
  query === pattern || query.includes(`${pattern} `) || query.includes(` ${pattern}`);

const NEGATION_PREFIXES = ['anything but', 'avoid', 'except', 'no', 'not', 'without'] as const;
const REQUEST_FRAMING_TERMS = new Set([
  'a', 'an', 'at', 'can', 'could', 'do', 'for', 'go', 'i', 'like', 'me', 'please',
  'the', 'to', 'visit', 'want', 'would', 'you',
]);

const normalizeDiscoveryText = (value: string): string => value
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const meaningfulTermsFor = (value: string): string[] => normalizeDiscoveryText(value)
  .split(' ')
  .filter((term) => term.length > 0 && !REQUEST_FRAMING_TERMS.has(term));

const removeNegationPrefix = (query: string): { negated: boolean; positiveQuery: string } => {
  const normalized = normalizeDiscoveryText(query);
  const prefix = NEGATION_PREFIXES.find((candidate) =>
    normalized === candidate || normalized.startsWith(`${candidate} `));
  return prefix
    ? { negated: true, positiveQuery: normalized.slice(prefix.length).trim() }
    : { negated: false, positiveQuery: normalized };
};

export const getDiscoveryCandidateTerms = (intent: DiscoveryIntent): string[] => {
  if (!intent.normalizedQuery) return [];

  return Array.from(
    new Set(
      KEYWORD_RULES.flatMap((rule) =>
        rule.patterns.some((pattern) => includesPhrase(intent.normalizedQuery, pattern))
          ? rule.candidateTerms
          : [],
      ),
    ),
  );
};

export const matchDiscoveryIntent = (
  candidate: DiscoveryCandidate,
  intent: DiscoveryIntent,
): number => {
  const terms = getDiscoveryCandidateTerms(intent);
  if (terms.length === 0) return 0;

  const candidateText = [candidate.name, candidate.category ?? '', ...candidate.tags]
    .join(' ')
    .toLowerCase();
  const matches = terms.filter((term) => candidateText.includes(term)).length;
  return Math.min(1, matches / Math.min(terms.length, 2));
};

export const preferDiscoveryIntentMatches = (
  candidates: DiscoveryCandidate[],
  intent: DiscoveryIntent,
): DiscoveryCandidate[] => {
  const query = intent.normalizedQuery;
  if (!query) return candidates;
  const { negated, positiveQuery } = removeNegationPrefix(query);
  const meaningfulQuerySignature = meaningfulTermsFor(positiveQuery).join(' ');
  const exactNameMatches = candidates.filter((candidate) => {
    const normalizedCandidateName = normalizeDiscoveryText(candidate.name);
    return normalizedCandidateName === positiveQuery ||
      (meaningfulQuerySignature.length > 0 &&
        meaningfulQuerySignature === meaningfulTermsFor(normalizedCandidateName).join(' '));
  });
  // A negated named place is not permission to silently substitute an
  // unrelated place. Keep the result honest and let the caller ask again.
  if (negated && exactNameMatches.length > 0) return [];
  if (exactNameMatches.length > 0) return exactNameMatches;

  const requiresHiking = /\b(hike|hiking|trail|walk|walking)\b/.test(query);
  const requiresVegetarian = /\b(vegetarian|veggie|vegan)\b/.test(query);
  const requiresLiveMusic = /\b(live music|concert|gig)\b/.test(query);
  if (requiresHiking || requiresVegetarian || requiresLiveMusic) {
    return candidates.filter((candidate) => {
      const metadata = new Set([
        ...candidate.tags,
        ...(candidate.types ?? []).map((type) => type.replaceAll('_', ' ')),
      ]);
      if (requiresHiking) {
        return ['hiking area', 'park', 'national park', 'botanical garden', 'outdoors', 'walking', 'adventure']
          .some((term) => metadata.has(term));
      }
      if (requiresVegetarian) {
        return candidate.servesVegetarianFood === true || metadata.has('vegetarian') || metadata.has('vegetarian restaurant');
      }
      return (isEventCandidate(candidate) || candidate.liveMusic === true) || ['live music', 'live music venue', 'concert hall', 'performing arts theater', 'night club', 'nightlife', 'entertainment', 'culture']
        .some((term) => metadata.has(term));
    });
  }

  const matchedCandidates = candidates.filter(
    (candidate) => matchDiscoveryIntent(candidate, intent) > 0,
  );
  if (matchedCandidates.length > 0) return matchedCandidates;
  // Provider text search already supplies relevance evidence. The curated
  // demo has no such evidence, so an unsupported mock query fails honestly.
  return candidates.filter((candidate) => candidate.provider !== 'mock');
};
