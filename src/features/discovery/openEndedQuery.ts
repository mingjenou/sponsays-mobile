import type { DiscoveryContext } from './context';
import { GLOBAL_MVP_DISPLAY_LOCALE } from '../platform/presentation';

/** Provider-only evidence intent for a blank SponSays search; user context stays blank. */
export const DEFAULT_OPEN_ENDED_DISCOVERY_QUERY = 'What is there to do?';
export const DEFAULT_OPEN_ENDED_EVENT_QUERY = 'What events are happening today?';

export interface OpenDiscoveryQuestions {
  readonly activities: string;
  readonly events: string;
}

const trimQuestion = (value: string): string => value.replace(/\?+$/, '');

const selectedLocationPhrase = (context: DiscoveryContext): string => {
  if (context.locationMode === 'DESTINATION') return ` in ${context.locationLabel}`;
  return ' near my current location';
};

const selectedDateTimePhrase = (context: DiscoveryContext): string => {
  const selected = new Date(context.requestedDateTime);
  const date = new Intl.DateTimeFormat(GLOBAL_MVP_DISPLAY_LOCALE, {
    timeZone: context.timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(selected);
  const time = new Intl.DateTimeFormat(GLOBAL_MVP_DISPLAY_LOCALE, {
    timeZone: context.timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(selected);
  return ` at ${time} on ${date}`;
};

/**
 * The two questions behind an empty SponSays request. Providers still receive
 * structured coordinates and time windows; these questions do not replace the
 * authoritative DiscoveryContext.
 */
export const createOpenDiscoveryQuestions = (
  context: DiscoveryContext,
): OpenDiscoveryQuestions => {
  if (context.temporalMode === 'NOW' && context.locationMode === 'CURRENT') {
    return {
      activities: DEFAULT_OPEN_ENDED_DISCOVERY_QUERY,
      events: DEFAULT_OPEN_ENDED_EVENT_QUERY,
    };
  }
  const location = selectedLocationPhrase(context);
  if (context.temporalMode === 'NOW') {
    return {
      activities: `${trimQuestion(DEFAULT_OPEN_ENDED_DISCOVERY_QUERY)}${location}?`,
      events: `${trimQuestion(DEFAULT_OPEN_ENDED_EVENT_QUERY)}${location}?`,
    };
  }
  const when = selectedDateTimePhrase(context);
  return {
    activities: `${trimQuestion(DEFAULT_OPEN_ENDED_DISCOVERY_QUERY)}${when}${location}?`,
    events: `What events are happening${when}${location}?`,
  };
};

/** Only generic, standalone questions enter broad discovery; qualifiers keep typed intent. */
export const isOpenEndedDiscoveryQuery = (query: string): boolean => {
  const normalized = query.toLowerCase().replace(/[’']/g, "'")
    .replace(/[?.!,]+/g, ' ').replace(/\s+/g, ' ').trim();
  return /^(?:what(?: is|'s) there to do|what (?:should|can) (?:i|we) do|anything to do)$/.test(normalized);
};

/** Generic event questions use structured event location/time, not a keyword filter. */
export const isOpenEndedEventQuery = (query: string): boolean =>
  /^what events are happening\b/i.test(query.trim());
