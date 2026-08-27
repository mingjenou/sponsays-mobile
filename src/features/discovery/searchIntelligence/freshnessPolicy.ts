import type { DiscoverySearchIntent, SearchFreshnessPolicy } from './types';

const liveIntents = new Set<DiscoverySearchIntent>(['right_now', 'whats_on', 'live_music', 'limited_time', 'nightlife', 'markets', 'sports']);
const recentIntents = new Set<DiscoverySearchIntent>(['local_experience', 'trip_discovery', 'tourist_highlights']);

export const resolveFreshnessPolicy = (
  intents: readonly DiscoverySearchIntent[],
  originalQuery = '',
): SearchFreshnessPolicy => {
  if (intents.some((intent) => liveIntents.has(intent))) {
    return {
      requirement: 'LIVE',
      maximumAgeMinutes: 30,
      preferredSourceClasses: ['EVENTS', 'STRUCTURED_EVENTS', 'PLACES', 'WEB_DISCOVERY'],
      requiresLiveVerification: true,
    };
  }
  if (/\b(today|tonight|tomorrow|this (?:afternoon|evening|weekend)|next (?:two|2) hours?|open|available|tickets?|current)\b/i.test(originalQuery)) {
    return {
      requirement: 'CURRENT_DAY',
      maximumAgeMinutes: 24 * 60,
      preferredSourceClasses: ['STRUCTURED_EVENTS', 'EVENTS', 'PLACES', 'WEB_DISCOVERY'],
      requiresLiveVerification: true,
    };
  }
  if (intents.some((intent) => recentIntents.has(intent))) {
    return {
      requirement: 'RECENT',
      maximumAgeMinutes: 7 * 24 * 60,
      preferredSourceClasses: ['TOURISM', 'PLACES', 'WEB_DISCOVERY'],
      requiresLiveVerification: false,
    };
  }
  return {
    requirement: 'STABLE',
    maximumAgeMinutes: 30 * 24 * 60,
    preferredSourceClasses: ['PLACES', 'TOURISM', 'WEB_DISCOVERY'],
    requiresLiveVerification: false,
  };
};
