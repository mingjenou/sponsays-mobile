import type { DiscoverySearchIntent, ResolvedTimeWindow } from './types';

const intentTerms: Readonly<Record<DiscoverySearchIntent, readonly string[]>> = {
  whats_on: ['events and things on', 'official events'],
  right_now: ['open and happening now'],
  live_music: ['live music', 'gigs', 'concerts', 'jazz', 'acoustic music', 'open mic', 'music venues'],
  local_experience: ['local experiences', 'community events', 'independent venues', 'neighbourhood markets', 'local culture', 'small live music venues'],
  tourist_highlights: ['top attractions and highlights'],
  limited_time: ['limited-time and pop-up experiences'],
  food: ['restaurants cafes and food experiences'],
  nightlife: ['nightlife bars and entertainment'],
  social: ['social group activities'],
  culture: ['museums galleries theatre and culture'],
  markets: ['public markets', 'night markets', 'makers markets', 'food markets', 'vintage markets', 'artisan markets'],
  sports: ['sports matches and recreation'],
  trip_discovery: ['things to do while visiting'],
  open_discovery: ['interesting things to do'],
};

const clean = (value: string): string => value.replace(/\s+/g, ' ').trim();

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const stripResolvedTemporalExpression = (
  originalQuery: string,
  resolvedExpression?: string,
): string => {
  if (!resolvedExpression) return clean(originalQuery);
  return clean(originalQuery
    .replace(new RegExp(`\\b${escapeRegExp(resolvedExpression)}\\b`, 'i'), ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/^[,.;!?\s]+|[,.;!?\s]+$/g, ''));
};

export const expandSearchQuery = (
  originalQuery: string,
  intent: DiscoverySearchIntent,
  timeWindow: ResolvedTimeWindow,
  locationLabel: string,
  resolvedTemporalExpression?: string,
): string[] => {
  const base = stripResolvedTemporalExpression(originalQuery, resolvedTemporalExpression) || intentTerms[intent][0]!;
  const date = timeWindow.dateKey;
  return [...new Set([
    clean(`${base} ${locationLabel} ${date}`),
    ...intentTerms[intent].slice(1).map((term) => clean(`${term} ${locationLabel} ${date}`)),
  ])];
};
