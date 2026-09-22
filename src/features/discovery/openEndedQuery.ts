/** Provider-only evidence intent for a blank SponSays search; user context stays blank. */
export const DEFAULT_OPEN_ENDED_DISCOVERY_QUERY = 'What is there to do?';

/** Only generic, standalone questions enter broad discovery; qualifiers keep typed intent. */
export const isOpenEndedDiscoveryQuery = (query: string): boolean => {
  const normalized = query.toLowerCase().replace(/[’']/g, "'")
    .replace(/[?.!,]+/g, ' ').replace(/\s+/g, ' ').trim();
  return /^(?:what(?: is|'s) there to do|what (?:should|can) (?:i|we) do|anything to do)$/.test(normalized);
};
