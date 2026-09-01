import type { CandidateSearchRequest } from './types';

const clamp = (value: number, minimum: number, maximum: number): number =>
  Math.max(minimum, Math.min(maximum, value));

const assertFiniteNumber = (value: number, label: string): void => {
  if (!Number.isFinite(value)) throw new Error(`${label} must be a finite number.`);
};

export const createCandidateSearchRequest = (
  input: {
    radiusMeters: number;
    limit?: number;
  },
): CandidateSearchRequest => {
  assertFiniteNumber(input.radiusMeters, 'Candidate search radius');
  assertFiniteNumber(input.limit ?? 24, 'Candidate search limit');

  return {
    radiusMeters: Math.round(clamp(input.radiusMeters, 100, 50_000)),
    limit: Math.round(clamp(input.limit ?? 24, 1, 50)),
  };
};
