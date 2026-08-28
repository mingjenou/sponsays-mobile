import type { DiscoveryLocationMode } from '@/src/features/discovery/context';

export type PlatformAnalyticsEventName =
  | 'discovery_requested'
  | 'discovery_resolved'
  | 'recommendation_shown'
  | 'recommendation_replaced'
  | 'recommendation_accepted'
  | 'plan_created'
  | 'experience_completed'
  | 'good_call_feedback';

export type PlatformLatencyBand = 'FAST' | 'MODERATE' | 'SLOW' | 'UNKNOWN';

export interface PlatformAnalyticsEvent {
  readonly name: PlatformAnalyticsEventName;
  readonly occurredAt: string;
  readonly dimensions: {
    readonly countryCode?: string;
    readonly locationMode?: DiscoveryLocationMode;
    readonly candidateKind?: 'PLACE' | 'ACTIVITY' | 'EVENT';
    readonly providerClass?: string;
    readonly latencyBand?: PlatformLatencyBand;
  };
}

/** Vendor-neutral contract only. Exact coordinates and raw query text are intentionally absent. */
export interface PlatformAnalyticsSink {
  record(event: PlatformAnalyticsEvent): void | Promise<void>;
}
