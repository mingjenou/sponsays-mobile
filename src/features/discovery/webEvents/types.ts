export const SOURCE_TIERS = [
  'TIER_1_OFFICIAL_STRUCTURED',
  'TIER_2_OFFICIAL_WEBSITE',
  'TIER_3_TRUSTED_AGGREGATOR',
  'TIER_4_WEB_DISCOVERY',
] as const;

export type SourceTier = (typeof SOURCE_TIERS)[number];

export const SOURCE_AUTHORITIES = [
  'OFFICIAL',
  'TICKETING',
  'TOURISM',
  'COUNCIL',
  'VENUE',
  'AGGREGATOR',
  'COMMUNITY',
  'UNKNOWN',
] as const;

export type SourceAuthority = (typeof SOURCE_AUTHORITIES)[number];

export const INGESTION_METHODS = [
  'API',
  'JSON_FEED',
  'RSS',
  'ATOM',
  'ICS',
  'SCHEMA_ORG',
  'STRUCTURED_HTML',
  'WEB_SEARCH',
  'MANUAL',
  'PARTNER',
] as const;

export type IngestionMethod = (typeof INGESTION_METHODS)[number];

export type StructuredFeedMethod = 'JSON_FEED' | 'RSS' | 'ATOM' | 'ICS' | 'SCHEMA_ORG';

export type SourceReviewStatus = 'APPROVED' | 'PENDING_REVIEW' | 'BLOCKED';

export interface GeographicScope {
  country: string;
  region?: string;
  city?: string;
}

export interface DiscoverySource extends GeographicScope {
  id: string;
  name: string;
  domain: string;
  categories: readonly string[];
  authority: SourceAuthority;
  tier: SourceTier;
  ingestionMethod: IngestionMethod;
  enabled: boolean;
  reviewStatus: SourceReviewStatus;
  priority: number;
  refreshIntervalMinutes: number;
  lastSuccessfulFetch?: string;
  lastFailure?: string;
  failureCount: number;
  termsNotes?: string;
  robotsPolicy?: string;
  structuredDataSupported?: boolean;
}

export interface SourcePack extends GeographicScope {
  id: string;
  name: string;
  sourceIds: readonly string[];
}

export const VERIFICATION_STATUSES = [
  'VERIFIED',
  'PROBABLE',
  'UNVERIFIED',
  'CONFLICTING',
  'STALE',
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const CANONICAL_EVENT_STATUSES = [
  'SCHEDULED',
  'CANCELLED',
  'POSTPONED',
  'RESCHEDULED',
  'MOVED_ONLINE',
  'ENDED',
  'UNKNOWN',
] as const;

export type CanonicalEventStatus = (typeof CANONICAL_EVENT_STATUSES)[number];

export type EventAttendanceMode = 'OFFLINE' | 'ONLINE' | 'MIXED' | 'UNKNOWN';

export interface SourceReference {
  sourceId: string;
  sourceName: string;
  sourceUrl: string;
  sourceAuthority: SourceAuthority;
  sourceTier: SourceTier;
  sourceRetrievedAt: string;
  sourcePublishedAt?: string;
  sourceLastModifiedAt?: string;
}

export interface FieldEvidence<T = unknown> {
  field: string;
  value: T;
  confidence: number;
  evidence?: string;
}

export interface EventProvenance extends SourceReference {
  provider: string;
  externalId?: string;
  fieldEvidence: readonly FieldEvidence[];
}

export interface EventVerification {
  status: VerificationStatus;
  confidence: number;
  lastVerifiedAt?: string;
  policyVersion: string;
  notes?: readonly string[];
}

export interface OpportunityScarcity {
  score: number;
  kind:
    | 'ONE_OFF'
    | 'ENDING_SOON'
    | 'LIMITED_OCCURRENCES'
    | 'RECURRING'
    | 'PERMANENT'
    | 'UNKNOWN';
  remainingOccurrences?: number;
  windowEndsAt?: string;
}

/**
 * Provider-independent event representation. Optional values are intentionally
 * left unknown until evidence supplies them; adapters must not infer them.
 */
export interface CanonicalEvent {
  kind: 'EVENT';
  id: string;
  canonicalKey?: string;
  provider: string;
  providerId?: string;
  name: string;
  description?: string;
  category?: string;
  subCategory?: string;
  tags: readonly string[];
  startsAt?: string;
  endsAt?: string;
  timeZone?: string;
  attendanceMode: EventAttendanceMode;
  venueName?: string;
  venueId?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  priceMin?: number;
  priceMax?: number;
  currency?: string;
  ticketUrl?: string;
  sourceUrl: string;
  sourceAuthority: SourceAuthority;
  verificationStatus: VerificationStatus;
  verificationConfidence: number;
  lastVerifiedAt?: string;
  eventStatus: CanonicalEventStatus;
  opportunityScarcity: OpportunityScarcity;
  provenance: readonly EventProvenance[];
}

/** A partial normalized record emitted by an adapter before canonicalisation. */
export interface PotentialEventRecord {
  kind: 'POTENTIAL_EVENT';
  provider: string;
  providerId?: string;
  name: string;
  description?: string;
  startsAt?: string;
  endsAt?: string;
  timeZone?: string;
  venueName?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  category?: string;
  source: SourceReference;
  fieldEvidence: readonly FieldEvidence[];
}

export interface VerificationControlProfile {
  version: string;
  recommendableStatuses: readonly VerificationStatus[];
  minimumRecommendationConfidence: number;
  aroundMeStatuses: readonly VerificationStatus[];
  maximumAgeMinutesByProximity: {
    imminent: number;
    upcoming: number;
    future: number;
  };
  authorityWeights: Readonly<Record<SourceAuthority, number>>;
}

export interface VerificationAssessment {
  eventId: string;
  verification: EventVerification;
  conflicts: readonly {
    field: string;
    sourceIds: readonly string[];
  }[];
  missingRequiredFields: readonly string[];
}

export type ProviderHealth = 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE' | 'SKIPPED';

export interface DiscoveryCountTrace {
  discovered: number;
  normalized: number;
  deduplicated: number;
  verified: number;
  eligible: number;
  ranked: number;
}

export interface ProviderTrace {
  providerId: string;
  sourceIds: readonly string[];
  health: ProviderHealth;
  latencyMs: number;
  costUnits: number;
  counts: DiscoveryCountTrace;
  failureCode?: string;
}

/**
 * Operational trace data deliberately excludes raw queries and precise user
 * coordinates. A coarse destination key is sufficient for diagnostics.
 */
export interface DiscoveryTrace {
  requestId: string;
  destinationKey?: string;
  startedAt: string;
  completedAt?: string;
  sourcesAttempted: readonly string[];
  sourcesSucceeded: readonly string[];
  sourcesFailed: readonly string[];
  providers: readonly ProviderTrace[];
  totals: DiscoveryCountTrace;
  selectedCandidateId?: string;
  totalLatencyMs: number;
  totalCostUnits: number;
}

/** Backend resource limits; unrelated to the user's price preference. */
export interface DiscoveryBudgetConfig {
  maxProviderCalls: number;
  maxWebSearches: number;
  maxResultsPerWebSearch: number;
  maxPagesFetched: number;
  maxExtractionCalls: number;
  maxExtractionTokens: number;
  maxLatencyMs: number;
  maxResponseBytes: number;
  maxRedirects: number;
}

export const DEFAULT_DISCOVERY_BUDGET: Readonly<DiscoveryBudgetConfig> = Object.freeze({
  maxProviderCalls: 8,
  maxWebSearches: 3,
  maxResultsPerWebSearch: 8,
  maxPagesFetched: 6,
  maxExtractionCalls: 3,
  maxExtractionTokens: 6_000,
  maxLatencyMs: 8_000,
  maxResponseBytes: 1_000_000,
  maxRedirects: 3,
});

export interface DiscoveryCacheKeyParts {
  destinationKey: string;
  localDateWindow: string;
  normalizedIntent: string;
  providerId: string;
  sourceId?: string;
}

export type DiscoveryCacheLayer =
  | 'SEARCH_QUERY'
  | 'PAGE_RETRIEVAL'
  | 'STRUCTURED_EVENT'
  | 'VERIFICATION';

export interface DiscoveryCachePolicy {
  layer: DiscoveryCacheLayer;
  ttlSeconds: number;
  reverifyBeforeRecommendation: boolean;
}
