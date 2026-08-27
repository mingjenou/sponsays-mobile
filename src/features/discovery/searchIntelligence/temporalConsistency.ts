import type { ActivityCandidate } from '../activityCandidate';
import type { ResolvedTimeWindow } from './types';

export type TemporalConsistencyStatus =
  | 'CONSISTENT'
  | 'CONFLICT'
  | 'INSUFFICIENT_EVIDENCE'
  | 'OUTSIDE_REQUEST_WINDOW';

export interface TemporalConsistencyResult {
  readonly status: TemporalConsistencyStatus;
  readonly eventStartsAt?: string;
  readonly publicationDates: readonly string[];
  readonly sourceModifiedDates: readonly string[];
  readonly conflictingStartTimes: readonly string[];
}

export interface TemporalConsistencyValidator {
  validate(candidate: ActivityCandidate, windows: readonly ResolvedTimeWindow[]): TemporalConsistencyResult;
}

const validDate = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));

const overlaps = (startsAt: string, endsAt: string | undefined, window: ResolvedTimeWindow): boolean => {
  const start = Date.parse(startsAt);
  const end = validDate(endsAt) ? Date.parse(endsAt) : start;
  return start <= Date.parse(window.endsAt) && end >= Date.parse(window.startsAt);
};

/** Publication evidence is freshness only; it never substitutes for an event occurrence datetime. */
export const validateTemporalConsistency = (
  candidate: ActivityCandidate,
  windows: readonly ResolvedTimeWindow[],
): TemporalConsistencyResult => {
  const publicationDates = candidate.provenance.map(({ publishedAt }) => publishedAt).filter(validDate);
  const sourceModifiedDates = [candidate.freshness.sourceModifiedAt].filter(validDate);
  const supportedStartTimes = candidate.provenance
    .filter(({ fieldsSupported }) => fieldsSupported.includes('startTime'))
    .map(({ sourceId }) => candidate.fieldConfidence.startTime?.sourceId === sourceId
      ? candidate.fieldConfidence.startTime.value
      : undefined)
    .filter(validDate);
  const startEvidence = [candidate.startsAt, ...supportedStartTimes].filter(validDate);
  const uniqueStarts = [...new Set(startEvidence)];

  if (!candidate.startsAt) {
    return { status: 'INSUFFICIENT_EVIDENCE', publicationDates, sourceModifiedDates, conflictingStartTimes: uniqueStarts };
  }
  if (uniqueStarts.some((value) => value !== candidate.startsAt)) {
    return { status: 'CONFLICT', eventStartsAt: candidate.startsAt, publicationDates, sourceModifiedDates, conflictingStartTimes: uniqueStarts };
  }
  if (!windows.some((window) => overlaps(candidate.startsAt!, candidate.endsAt, window))) {
    return { status: 'OUTSIDE_REQUEST_WINDOW', eventStartsAt: candidate.startsAt, publicationDates, sourceModifiedDates, conflictingStartTimes: [] };
  }
  return { status: 'CONSISTENT', eventStartsAt: candidate.startsAt, publicationDates, sourceModifiedDates, conflictingStartTimes: [] };
};

export const temporalConsistencyValidator: TemporalConsistencyValidator = {
  validate: validateTemporalConsistency,
};
