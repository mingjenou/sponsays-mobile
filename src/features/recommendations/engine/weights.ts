export const BASE_WEIGHTS = {
  discoveryIntent: 0.34,
  interest: 0.14,
  distance: 0.14,
  budget: 0.1,
  quality: 0.16,
  partyFit: 0.06,
  novelty: 0.06,
} as const;

export const SPONTANEOUS_CONFIG = {
  poolSize: 7,
  scorePower: 3,
  minimumRelativeScore: 0.72,
} as const;
