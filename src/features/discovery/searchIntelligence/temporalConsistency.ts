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
  readonly conflictingEndTimes: readonly string[];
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
    .map(({ fieldValues }) => fieldValues?.startTime)
    .filter(validDate);
  const supportedEndTimes = candidate.provenance
    .filter(({ fieldsSupported }) => fieldsSupported.includes('endTime'))
    .map(({ fieldValues }) => fieldValues?.endTime)
    .filter(validDate);
  const startEvidence = [candidate.startsAt, ...supportedStartTimes].filter(validDate);
  const uniqueStarts = [...new Set(startEvidence)];
  const endEvidence = [candidate.endsAt, ...supportedEndTimes].filter(validDate);
  const uniqueEnds = [...new Set(endEvidence)];

  if (!candidate.startsAt) {
    return {
      status: 'INSUFFICIENT_EVIDENCE', publicationDates, sourceModifiedDates,
      conflictingStartTimes: uniqueStarts, conflictingEndTimes: uniqueEnds,
    };
  }
  if (uniqueStarts.some((value) => value !== candidate.startsAt) ||
    uniqueEnds.some((value) => value !== candidate.endsAt)) {
    return {
      status: 'CONFLICT', eventStartsAt: candidate.startsAt, publicationDates, sourceModifiedDates,
      conflictingStartTimes: uniqueStarts, conflictingEndTimes: uniqueEnds,
    };
  }
  if (!windows.some((window) => overlaps(candidate.startsAt!, candidate.endsAt, window))) {
    return {
      status: 'OUTSIDE_REQUEST_WINDOW', eventStartsAt: candidate.startsAt, publicationDates, sourceModifiedDates,
      conflictingStartTimes: [], conflictingEndTimes: [],
    };
  }
  return {
    status: 'CONSISTENT', eventStartsAt: candidate.startsAt, publicationDates, sourceModifiedDates,
    conflictingStartTimes: [], conflictingEndTimes: [],
  };
};

export const temporalConsistencyValidator: TemporalConsistencyValidator = {
  validate: validateTemporalConsistency,
};
