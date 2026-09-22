import type { DiscoveryContext } from '../context';
import type { DiscoverySearchIntent } from './types';
import { isOpenEndedDiscoveryQuery } from '../openEndedQuery';

export { isOpenEndedDiscoveryQuery } from '../openEndedQuery';

export interface SemanticIntentClassifier {
  classify(query: string, context: DiscoveryContext): Promise<readonly DiscoverySearchIntent[]>;
}

const rules: readonly [RegExp, DiscoverySearchIntent][] = [
  [/\bwhat(?:'s| is) on\b|\bevents?\b/i, 'whats_on'],
  [/\bright now\b|\bnow\b/i, 'right_now'],
  [/\blive music\b|\bgig(?:s)?\b|\bconcert(?:s)?\b/i, 'live_music'],
  [/\blocal(?:s| experience| favourite| favorite)?\b|\bhidden gem/i, 'local_experience'],
  [/\btourist|\bhighlights?|\bsightseeing|\battractions?\b/i, 'tourist_highlights'],
  [/\blimited|\bpop[ -]?up|\btemporary|\bseasonal/i, 'limited_time'],
  [/\bfood|\beat|\bdinner|\blunch|\bbreakfast|\brestaurant|\bcafe|\bbakery/i, 'food'],
  [/\bnightlife|\bbar|\bclub|\blate night/i, 'nightlife'],
  [/\bfriends?|\bcouple|\bfamily|\bsocial|\bgroup/i, 'social'],
  [/\bcultur|\bmuseum|\bgallery|\btheatre|\btheater|\bart\b/i, 'culture'],
  [/\bmarkets?\b/i, 'markets'],
  [/\bsport|\bmatch|\bgame\b/i, 'sports'],
  [/\btrip|\bvisit|\bholiday|\bvacation|\bitinerary/i, 'trip_discovery'],
];

/** Deterministic M1 classifier. Semantic classification is an injected future seam, not a client API call. */
export const classifySearchIntents = (
  query: string,
  context: DiscoveryContext,
): DiscoverySearchIntent[] => {
  const found = rules.filter(([pattern]) => pattern.test(query)).map(([, intent]) => intent);
  if (!query.trim()) {
    if (context.temporalMode === 'NOW') found.push('right_now');
    found.push('open_discovery');
  } else if (!found.length || isOpenEndedDiscoveryQuery(query)) {
    found.push('open_discovery');
  }
  return [...new Set(found)];
};
