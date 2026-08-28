import type { ActivityCandidate, OpportunityScarcity } from './activityCandidate';

export interface SourceDiversityContext {
  readonly recentSourceIds: readonly string[];
}

export interface SourceDiversityPolicy {
  penalty(candidate: ActivityCandidate, context: SourceDiversityContext): number;
}

/** A bounded hook only; Task 4E owns configurable weights and thresholds. */
export const sourceDiversityPenalty: SourceDiversityPolicy = {
  penalty(candidate, context) {
    const sourceIds = new Set(candidate.provenance.map((evidence) => evidence.sourceId));
    const recentMatches = context.recentSourceIds.filter((sourceId) => sourceIds.has(sourceId)).length;
    return Math.min(1, recentMatches / Math.max(1, context.recentSourceIds.length));
  },
};

export const classifyOpportunityScarcity = (candidate: Pick<ActivityCandidate, 'kind' | 'startsAt' | 'endsAt' | 'recurrence'>): OpportunityScarcity => {
  if (candidate.recurrence) return 'RECURRING';
  if (candidate.kind !== 'EVENT' || !candidate.startsAt) return 'PERMANENT';
  if (!candidate.endsAt) return 'ONE_OFF';
  const duration = Date.parse(candidate.endsAt) - Date.parse(candidate.startsAt);
  return duration <= 12 * 60 * 60_000 ? 'TONIGHT_ONLY' : 'TEMPORARY';
};

export const candidateFreshnessAgeMinutes = (candidate: ActivityCandidate, now = new Date()): number =>
  Math.max(0, (now.getTime() - Date.parse(candidate.freshness.lastVerifiedAt ?? candidate.freshness.retrievedAt)) / 60_000);
