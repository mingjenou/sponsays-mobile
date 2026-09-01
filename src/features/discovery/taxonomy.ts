export type DiscoveryConcept =
  | 'active'
  | 'coffee'
  | 'culture'
  | 'family'
  | 'food'
  | 'free'
  | 'hidden_gem'
  | 'live_music'
  | 'nightlife'
  | 'outdoors'
  | 'relaxed'
  | 'vegetarian';

interface DiscoveryConceptRule {
  concept: DiscoveryConcept;
  queryPatterns: readonly string[];
  candidateTerms: readonly string[];
}

export const DISCOVERY_CONCEPT_RULES: readonly DiscoveryConceptRule[] = [
  {
    concept: 'outdoors',
    queryPatterns: ['hike', 'hiking', 'walk', 'walking', 'nature', 'outdoor', 'outdoors', 'garden'],
    candidateTerms: ['outdoors', 'walking', 'adventure', 'walk', 'garden'],
  },
  {
    concept: 'active',
    queryPatterns: ['active', 'activity', 'activities', 'adventure', 'adventurous', 'exercise', 'sport'],
    candidateTerms: ['activities', 'adventure', 'outdoors', 'walking'],
  },
  {
    concept: 'vegetarian',
    queryPatterns: ['vegetarian', 'veggie', 'plant based', 'plant-based'],
    candidateTerms: ['vegetarian', 'plant based', 'plant-based'],
  },
  {
    concept: 'food',
    queryPatterns: ['food', 'eat', 'dinner', 'lunch', 'breakfast', 'restaurant', 'meal'],
    candidateTerms: ['food', 'food & drinks', 'restaurant'],
  },
  {
    concept: 'live_music',
    queryPatterns: ['live music', 'music', 'concert', 'gig', 'band'],
    candidateTerms: ['live music'],
  },
  {
    concept: 'coffee',
    queryPatterns: ['coffee', 'cafe', 'café'],
    candidateTerms: ['coffee', 'cafe', 'café'],
  },
  {
    concept: 'culture',
    queryPatterns: ['art', 'arts', 'exhibition', 'gallery', 'museum', 'culture'],
    candidateTerms: ['culture', 'gallery', 'museum', 'art'],
  },
  {
    concept: 'free',
    queryPatterns: ['free', 'no cost', 'zero cost'],
    candidateTerms: ['free'],
  },
  {
    concept: 'hidden_gem',
    queryPatterns: ['unusual', 'hidden', 'hidden gem', 'surprise', 'different'],
    candidateTerms: ['hidden gems', 'hidden gem'],
  },
  {
    concept: 'relaxed',
    queryPatterns: ['relaxed', 'relaxing', 'chill', 'quiet', 'calm', 'easy'],
    candidateTerms: ['chill', 'relaxed', 'quiet'],
  },
  {
    concept: 'nightlife',
    queryPatterns: ['nightlife', 'night out', 'drinks', 'bar', 'pub'],
    candidateTerms: ['nightlife', 'drinks', 'bar'],
  },
  {
    concept: 'family',
    queryPatterns: ['family', 'family friendly', 'kids', 'children'],
    candidateTerms: ['family', 'good for children'],
  },
] as const;

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'anything',
  'around',
  'at',
  'do',
  'for',
  'fun',
  'i',
  'in',
  'me',
  'my',
  'near',
  'of',
  'or',
  'please',
  'something',
  'the',
  'to',
  'today',
  'tomorrow',
  'tonight',
  'us',
  'want',
  'we',
  'with',
]);

const NEGATION_PREFIXES = ['anything but', 'avoid', 'except', 'no', 'not', 'without'] as const;

const REQUEST_FRAMING_TERMS = new Set(['visit']);

const LOCATION_FRAMING_TERMS = new Set(['adelaide', 'sa']);

const BROAD_DISCOVERY_TERMS = new Set(['anything', 'something']);

export const normalizeDiscoveryText = (value: string): string =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9&$-]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');

export const includesDiscoveryPhrase = (text: string, phrase: string): boolean => {
  const normalizedPhrase = normalizeDiscoveryText(phrase);
  return text === normalizedPhrase || text.startsWith(`${normalizedPhrase} `) ||
    text.endsWith(` ${normalizedPhrase}`) || text.includes(` ${normalizedPhrase} `);
};

export const isNegatedDiscoveryPhrase = (query: string, phrase: string): boolean =>
  NEGATION_PREFIXES.some((prefix) => includesDiscoveryPhrase(query, `${prefix} ${phrase}`));

export const getDiscoveryQueryTerms = (query: string): string[] => {
  const normalizedQuery = normalizeDiscoveryText(query);
  return normalizedQuery
    .split(' ')
    .filter(
      (term) =>
        term.length > 1 &&
        !STOP_WORDS.has(term) &&
        (!REQUEST_FRAMING_TERMS.has(term) ||
          isNegatedDiscoveryPhrase(normalizedQuery, term)) &&
        !LOCATION_FRAMING_TERMS.has(term) &&
        !NEGATION_PREFIXES.some((prefix) => prefix === term),
    );
};

export const getPositiveDiscoveryQueryTerms = (query: string): string[] => {
  const negatedTerms = new Set(
    DISCOVERY_CONCEPT_RULES.flatMap((rule) =>
      rule.queryPatterns.some((pattern) => isNegatedDiscoveryPhrase(query, pattern))
        ? rule.queryPatterns
            .filter((pattern) => isNegatedDiscoveryPhrase(query, pattern))
            .flatMap((pattern) => getDiscoveryQueryTerms(pattern))
        : [],
    ),
  );
  return getDiscoveryQueryTerms(query).filter((term) => !negatedTerms.has(term));
};

export const isBroadDiscoveryQuery = (query: string): boolean => {
  const tokens = normalizeDiscoveryText(query).split(' ').filter(Boolean);
  return (
    tokens.some((term) => BROAD_DISCOVERY_TERMS.has(term)) &&
    getPositiveDiscoveryQueryTerms(query).length === 0
  );
};
