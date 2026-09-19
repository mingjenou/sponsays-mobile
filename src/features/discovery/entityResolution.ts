import type { ActivityCandidate } from './activityCandidate';
import {
  fieldAuthorityVerificationEngine,
  type VerificationEngine,
} from './verification';

export interface EntityResolutionMatch {
  readonly matches: boolean;
  readonly score: number;
  readonly signals: readonly ('EXTERNAL_ID' | 'NAME' | 'COORDINATES' | 'ADDRESS' | 'WEBSITE' | 'VENUE_TIME')[];
}

export interface EntityResolution {
  compare(left: ActivityCandidate, right: ActivityCandidate): EntityResolutionMatch;
  resolve(candidates: readonly ActivityCandidate[]): readonly ActivityCandidate[];
}

const normalizeText = (value: string | undefined): string => (value ?? '')
  .toLocaleLowerCase()
  .replace(/\b(visit|the|experience|official|at)\b/g, ' ')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const tokenSimilarity = (left: string, right: string): number => {
  const leftTokens = new Set(left.split(' ').filter(Boolean));
  const rightTokens = new Set(right.split(' ').filter(Boolean));
  if (!leftTokens.size || !rightTokens.size) return 0;
  const overlap = [...leftTokens].filter((token) => rightTokens.has(token)).length;
  return overlap / Math.min(leftTokens.size, rightTokens.size);
};

const distanceMetres = (left: ActivityCandidate, right: ActivityCandidate): number | undefined => {
  if (left.latitude === undefined || left.longitude === undefined || right.latitude === undefined || right.longitude === undefined) return undefined;
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDelta = radians(right.latitude - left.latitude);
  const longitudeDelta = radians(right.longitude - left.longitude);
  const value = Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(left.latitude)) * Math.cos(radians(right.latitude)) * Math.sin(longitudeDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
};

const sourceHosts = (candidate: ActivityCandidate): readonly string[] => candidate.provenance.flatMap((evidence) => {
  if (!evidence.url) return [];
  try { return [new URL(evidence.url).hostname.replace(/^www\./, '')]; } catch { return []; }
});

const differentScheduledEvents = (left: ActivityCandidate, right: ActivityCandidate): boolean => {
  if (left.kind !== 'EVENT' || right.kind !== 'EVENT') return false;
  if (!left.startsAt || !right.startsAt) return false;
  const startDifference = Math.abs(Date.parse(left.startsAt) - Date.parse(right.startsAt));
  const titleSimilarity = tokenSimilarity(normalizeText(left.title), normalizeText(right.title));
  if (startDifference <= 30 * 60_000) return titleSimilarity < 0.6;
  const authorities = [...left.provenance, ...right.provenance].map(({ authority }) => authority);
  const hasAuthoritativeSource = authorities.some((authority) =>
    ['OFFICIAL_ORGANIZER', 'OFFICIAL_VENUE', 'TICKETING'].includes(authority));
  const hasDiscoveryOnlySource = authorities.some((authority) =>
    ['TRUSTED_WEB', 'BLOG', 'SOCIAL', 'USER_GENERATED', 'UNKNOWN'].includes(authority));
  // Identically named records may contain a source conflict; let field authority
  // resolve it only when strong evidence and a lower-authority lead coexist.
  return titleSimilarity < 0.75 || !hasAuthoritativeSource || !hasDiscoveryOnlySource;
};

const compareCandidates = (left: ActivityCandidate, right: ActivityCandidate): EntityResolutionMatch => {
  if (left.kind !== right.kind) return { matches: false, score: 0, signals: [] };
  if (differentScheduledEvents(left, right)) return { matches: false, score: 0, signals: [] };
  const signals: EntityResolutionMatch['signals'][number][] = [];
  let score = 0;
  const leftIds = new Set(left.provenance.flatMap((evidence) => evidence.externalId ?? []));
  if (right.provenance.some((evidence) => evidence.externalId && leftIds.has(evidence.externalId))) {
    score += 5; signals.push('EXTERNAL_ID');
  }
  if (tokenSimilarity(normalizeText(left.title), normalizeText(right.title)) >= 0.75) {
    score += 2; signals.push('NAME');
  }
  const distance = distanceMetres(left, right);
  if (distance !== undefined && distance <= 150) {
    score += 3; signals.push('COORDINATES');
  }
  if (normalizeText(left.address) && normalizeText(left.address) === normalizeText(right.address)) {
    score += 2; signals.push('ADDRESS');
  }
  const leftHosts = sourceHosts(left);
  if (sourceHosts(right).some((host) => leftHosts.includes(host))) {
    score += 2; signals.push('WEBSITE');
  }
  if (normalizeText(left.venueName) && normalizeText(left.venueName) === normalizeText(right.venueName) &&
    left.startsAt && right.startsAt && Math.abs(Date.parse(left.startsAt) - Date.parse(right.startsAt)) <= 30 * 60_000) {
    score += 3; signals.push('VENUE_TIME');
  }
  // Name alone is never sufficient; require independent physical, URL, ID or venue/time evidence.
  const corroborated = signals.some((signal) => signal !== 'NAME');
  return { matches: corroborated && score >= 4, score, signals };
};

export const createEntityResolution = (
  verification: VerificationEngine = fieldAuthorityVerificationEngine,
): EntityResolution => ({
  compare: compareCandidates,
  resolve(candidates) {
    const groups: ActivityCandidate[][] = [];
    candidates.forEach((candidate) => {
      const group = groups.find((members) => members.some((member) => compareCandidates(member, candidate).matches));
      if (group) group.push(candidate);
      else groups.push([candidate]);
    });
    return groups.map((group) => verification.merge(group));
  },
});

export const entityResolution = createEntityResolution();
