export const createAuthDiscoveryReset = (_userId?: string | null) => ({
  candidatePool: null,
  candidatePoolKey: null,
  discoveryLocation: null,
  persistenceSession: null,
  currentRecommendationId: null,
  rejectedIds: [] as string[],
  replacementCount: 0,
  providerMessage: undefined,
  providerHealth: 'HEALTHY' as const,
  recommendation: undefined,
  status: 'idle' as const,
  locationLabel: 'Location used when you SponSay',
});
