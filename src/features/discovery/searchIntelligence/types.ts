import type { DiscoveryContext } from '../context';
import type { DiscoverySourceClass } from '../sourceRegistry';

export type DiscoverySearchIntent =
  | 'whats_on'
  | 'right_now'
  | 'live_music'
  | 'local_experience'
  | 'tourist_highlights'
  | 'limited_time'
  | 'food'
  | 'nightlife'
  | 'social'
  | 'culture'
  | 'markets'
  | 'sports'
  | 'trip_discovery'
  | 'open_discovery';

export type TemporalPrecedence = 'QUERY_TIME' | 'FILTER_TIME' | 'CONFLICT' | 'INHERITED';
export type TemporalResolutionIssue = 'WINDOW_ALREADY_PASSED';

export interface ResolvedTimeWindow {
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timeZone: string;
  readonly dateKey: string;
  readonly label: string;
}

export interface TemporalResolution {
  readonly resolvedTimeWindows: readonly ResolvedTimeWindow[];
  readonly precedence: TemporalPrecedence;
  readonly queryExpression?: string;
  readonly issue?: TemporalResolutionIssue;
  readonly conflict?: {
    readonly queryTimeWindows: readonly ResolvedTimeWindow[];
    readonly filterTimeWindow: ResolvedTimeWindow;
  };
}

export type SearchDepth = 'QUICK' | 'NORMAL' | 'DEEP';

export interface SearchBudget {
  readonly depth: SearchDepth;
  readonly maxQueries: number;
  readonly maxProviderCalls: number;
  readonly maxWebSearchCalls: number;
  readonly maxVerificationCalls: number;
  readonly maxLatencyMs: number;
}

export type FreshnessRequirement = 'LIVE' | 'CURRENT_DAY' | 'RECENT' | 'STABLE';

export interface SearchFreshnessPolicy {
  readonly requirement: FreshnessRequirement;
  readonly maximumAgeMinutes: number;
  readonly preferredSourceClasses: readonly DiscoverySourceClass[];
  readonly requiresLiveVerification: boolean;
}

export interface ResolvedSearchRequest {
  readonly originalQuery: string;
  /** The existing authoritative context; location/timezone are never copied into a competing model. */
  readonly discoveryContext: DiscoveryContext;
  readonly resolvedTimeWindows: readonly ResolvedTimeWindow[];
  readonly temporalPrecedence: TemporalPrecedence;
  readonly resolvedTemporalExpression?: string;
  readonly temporalIssue?: TemporalResolutionIssue;
  readonly discoveryIntents: readonly DiscoverySearchIntent[];
  readonly freshnessPolicy: SearchFreshnessPolicy;
  readonly searchBudget: SearchBudget;
  readonly requiresLiveVerification: boolean;
}

export interface PlannedSearchQuery {
  readonly id: string;
  readonly query: string;
  readonly intent: DiscoverySearchIntent;
  readonly timeWindow: ResolvedTimeWindow;
  readonly priority: number;
  readonly sourceClasses: readonly DiscoverySourceClass[];
  readonly requiresVerification: boolean;
  readonly freshnessRequirement: FreshnessRequirement;
  readonly geographyStrategy: 'PRIMARY' | 'WIDER_WITHIN_PRODUCT_CAP';
  readonly recoveryStage: 'PRIMARY' | 'WIDENED' | 'GEOGRAPHY_WIDENED' | 'ALTERNATE_SOURCE' | 'OFFICIAL_ESCALATION';
}

export interface SearchPlan {
  readonly originalQuery: string;
  readonly discoveryContext: DiscoveryContext;
  readonly resolvedTimeWindows: readonly ResolvedTimeWindow[];
  readonly discoveryIntents: readonly DiscoverySearchIntent[];
  readonly plannedQueries: readonly PlannedSearchQuery[];
  readonly sourceClasses: readonly DiscoverySourceClass[];
  readonly freshnessPolicy: SearchFreshnessPolicy;
  readonly searchBudget: SearchBudget;
  readonly requiresLiveVerification: boolean;
}

/** M1 seam only. M3 may populate these signals without changing the search contract. */
export interface LocalExperienceSignals {
  readonly localDistinctiveness?: number;
  readonly visitorRelevance?: number;
  readonly communityFrequency?: number;
  readonly evidenceSourceIds: readonly string[];
}
