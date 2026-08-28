import type { DiscoveryTimeMode } from '@/src/features/discovery/types';

export interface CandidatePresentationContext {
  requestedDateTime: string;
  timeZone: string;
  timeMode: DiscoveryTimeMode;
}
