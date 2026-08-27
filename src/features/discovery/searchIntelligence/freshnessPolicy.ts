import type { DiscoverySearchIntent, ResolvedTimeWindow, SearchFreshnessPolicy } from './types';

const liveIntents = new Set<DiscoverySearchIntent>(['right_now', 'whats_on', 'live_music', 'limited_time', 'nightlife', 'markets', 'sports']);
const recentIntents = new Set<DiscoverySearchIntent>(['local_experience', 'trip_discovery', 'tourist_highlights']);

const livePolicy = (): SearchFreshnessPolicy => ({
  requirement: 'LIVE',
  maximumAgeMinutes: 30,
  preferredSourceClasses: ['EVENTS', 'STRUCTURED_EVENTS', 'PLACES', 'WEB_DISCOVERY'],
  requiresLiveVerification: true,
});

const currentDayPolicy = (): SearchFreshnessPolicy => ({
  requirement: 'CURRENT_DAY',
  maximumAgeMinutes: 24 * 60,
  preferredSourceClasses: ['STRUCTURED_EVENTS', 'EVENTS', 'PLACES', 'WEB_DISCOVERY'],
  requiresLiveVerification: true,
});

export const resolveFreshnessPolicy = (
  intents: readonly DiscoverySearchIntent[],
  originalQuery = '',
  resolvedTimeWindows: readonly ResolvedTimeWindow[] = [],
  now: Date = new Date(),
): SearchFreshnessPolicy => {
  if (intents.includes('right_now') || /\b(right now|now|today|tonight|this (?:afternoon|evening)|next (?:two|2) hours?)\b/i.test(originalQuery)) {
    return livePolicy();
  }
  if (/\b(tomorrow|this weekend|open|available|tickets?|current)\b/i.test(originalQuery)) {
    return currentDayPolicy();
  }
  if (intents.some((intent) => liveIntents.has(intent))) {
    const earliestWindow = Math.min(...resolvedTimeWindows.map(({ startsAt }) => Date.parse(startsAt)));
    const hoursUntilWindow = Number.isFinite(earliestWindow)
      ? (earliestWindow - now.getTime()) / 3_600_000
      : 0;
    if (hoursUntilWindow <= 24) return livePolicy();
    return {
      requirement: 'RECENT',
      maximumAgeMinutes: 7 * 24 * 60,
      preferredSourceClasses: ['EVENTS', 'STRUCTURED_EVENTS', 'TOURISM', 'WEB_DISCOVERY'],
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
