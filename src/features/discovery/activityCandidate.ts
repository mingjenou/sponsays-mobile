import type { DiscoveryCandidate, DiscoveryCandidateKind, EventAttendanceMode } from '@/src/types/place';
import type {
  DiscoverySourceClass,
  LegalUsageStatus,
  SourceAuthority,
  WebSourceClassification,
} from './sourceRegistry';

export type CandidateVerificationStatus =
  | 'DISCOVERY_ONLY'
  | 'UNVERIFIED'
  | 'PARTIALLY_VERIFIED'
  | 'VERIFIED'
  | 'REJECTED';

export type CandidateEligibilityStatus =
  | 'DISCOVERY_ONLY'
  | 'NEEDS_VERIFICATION'
  | 'RECOMMENDATION_ELIGIBLE'
  | 'HARD_INVALID';

export type ConfidenceField =
  | 'venue'
  | 'location'
  | 'startTime'
  | 'endTime'
  | 'availability'
  | 'price'
  | 'openingStatus'
  | 'dietaryAttributes';

export interface FieldConfidence<T = unknown> {
  readonly value: T;
  readonly confidence: number;
  readonly sourceId: string;
  readonly verifiedAt?: string;
}

export interface SourceTemporalFieldValues {
  readonly startTime?: string;
  readonly endTime?: string;
}

export interface ActivitySourceEvidence {
  readonly sourceId: string;
  readonly sourceType: DiscoverySourceClass;
  readonly sourceName: string;
  readonly authority: SourceAuthority;
  readonly classification?: WebSourceClassification;
  readonly externalId?: string;
  readonly url?: string;
  readonly retrievedAt: string;
  readonly publishedAt?: string;
  readonly confidence: number;
  readonly fieldsSupported: readonly ConfidenceField[];
  readonly fieldValues?: SourceTemporalFieldValues;
}

export type OpportunityScarcity =
  | 'ONE_OFF'
  | 'TONIGHT_ONLY'
  | 'WEEKEND_ONLY'
  | 'TEMPORARY'
  | 'SEASONAL'
  | 'RECURRING'
  | 'PERMANENT'
  | 'UNKNOWN';

export interface CandidateFreshness {
  readonly retrievedAt: string;
  readonly lastVerifiedAt?: string;
  readonly sourceModifiedAt?: string;
}

export interface CandidateRankingSignals {
  readonly trendScore?: number;
  readonly noveltyScore?: number;
  readonly qualityScore?: number;
  readonly freshnessScore?: number;
  readonly scarcityScore?: number;
}

/**
 * Provider-independent activity intelligence. Incomplete leads are valid here;
 * they cannot enter today's recommendation engine until explicitly eligible.
 */
export interface ActivityCandidate {
  readonly activityId?: string;
  readonly canonicalActivityId?: string;
  /** Provider occurrence identity when the record represents one scheduled event. */
  readonly eventOccurrenceId?: string;
  readonly kind: DiscoveryCandidateKind;
  readonly title: string;
  readonly description?: string;
  readonly category?: string;
  readonly subcategories: readonly string[];
  readonly tags: readonly string[];
  readonly venueName?: string;
  readonly venueId?: string;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly address?: string;
  readonly city?: string;
  readonly country?: string;
  readonly timeZone?: string;
  readonly startsAt?: string;
  readonly endsAt?: string;
  readonly attendanceMode?: EventAttendanceMode;
  readonly recurrence?: string;
  readonly eventStatus?: string;
  readonly openNow?: boolean;
  readonly nextCloseAt?: string;
  readonly priceMin?: number;
  readonly priceMax?: number;
  readonly currency?: string;
  readonly free?: boolean;
  readonly bookingRequired?: boolean;
  readonly availabilityStatus?: string;
  readonly bookingUrl?: string;
  readonly attributes?: Readonly<Record<string, unknown>>;
  readonly provenance: readonly ActivitySourceEvidence[];
  readonly fieldConfidence: Readonly<Partial<Record<ConfidenceField, FieldConfidence>>>;
  readonly sourceConfidence?: number;
  readonly rankingSignals?: CandidateRankingSignals;
  readonly freshness: CandidateFreshness;
  readonly scarcity: OpportunityScarcity;
  readonly verificationStatus: CandidateVerificationStatus;
  readonly eligibilityStatus: CandidateEligibilityStatus;
  readonly legalUsageStatus: LegalUsageStatus;
  /** Highest permitted role of the originating web evidence, when applicable. */
  readonly webClassification?: WebSourceClassification;
  /** Existing normalized record retained for today's UI and recommendation engine. */
  readonly recommendationCandidate?: DiscoveryCandidate;
}

export interface FinalistSourceIdentitySnapshot {
  readonly sourceId: string;
  readonly externalId?: string;
  readonly url?: string;
}

export interface FinalistLocationSnapshot {
  readonly latitude?: number;
  readonly longitude?: number;
}

export interface FinalistEventTimingSnapshot {
  readonly startsAt?: string;
  readonly endsAt?: string;
  readonly timeZone?: string;
}

/**
 * Provider-independent facts captured when a finalist is selected. Optional
 * values stay absent when the source did not establish them.
 */
export interface FinalistIdentitySnapshot {
  readonly version: 1;
  readonly kind: DiscoveryCandidateKind;
  readonly canonicalActivityId?: string;
  readonly activityId?: string;
  readonly eventOccurrenceId?: string;
  readonly sourceRecords: readonly FinalistSourceIdentitySnapshot[];
  readonly venueId?: string;
  readonly venueName?: string;
  readonly timing?: FinalistEventTimingSnapshot;
  readonly title: string;
  readonly category?: string;
  readonly location?: FinalistLocationSnapshot;
  readonly address?: string;
  readonly tags: readonly string[];
}

export interface TrendSignal {
  readonly source: string;
  readonly entityCandidate: string;
  readonly mentionCount?: number;
  readonly velocity?: number;
  readonly engagement?: number;
  readonly observedAt: string;
  readonly confidence: number;
}

export interface UserSharedDiscovery {
  readonly id: string;
  readonly userId: string;
  readonly url: string;
  readonly sourcePlatform?: string;
  readonly submittedAt: string;
  readonly status: 'SUBMITTED' | 'VERIFYING' | 'VERIFIED' | 'REJECTED';
  readonly candidateId?: string;
}

export interface MerchantSubmission {
  readonly id: string;
  readonly merchantId: string;
  readonly url?: string;
  readonly submittedAt: string;
  readonly status: 'SUBMITTED' | 'VERIFYING' | 'VERIFIED' | 'REJECTED';
  readonly candidateId?: string;
}

const sourceDetailsFor = (candidate: DiscoveryCandidate): Pick<ActivitySourceEvidence, 'sourceId' | 'sourceType' | 'sourceName' | 'authority' | 'classification'> => {
  if (candidate.provider === 'google_places') {
    return { sourceId: 'google-places', sourceType: 'PLACES', sourceName: 'Google Maps', authority: 'GOOGLE', classification: 'CORROBORATED' };
  }
  if (candidate.provider === 'ticketmaster') {
    return { sourceId: 'ticketmaster', sourceType: 'EVENTS', sourceName: 'Ticketmaster', authority: 'TICKETING', classification: 'AUTHORITATIVE' };
  }
  return { sourceId: candidate.provider, sourceType: 'PLACES', sourceName: candidate.sourceName ?? 'SponSays demo', authority: 'UNKNOWN', classification: 'DISCOVERY_ONLY' };
};

const scarcityFor = (candidate: DiscoveryCandidate): OpportunityScarcity => {
  if (candidate.kind !== 'EVENT') return 'PERMANENT';
  if (!candidate.endsAt) return 'ONE_OFF';
  return Date.parse(candidate.endsAt) - Date.parse(candidate.startsAt) <= 12 * 60 * 60_000
    ? 'TONIGHT_ONLY'
    : 'TEMPORARY';
};

export const normalizeDiscoveryCandidate = (
  candidate: DiscoveryCandidate,
  retrievedAt = new Date().toISOString(),
): ActivityCandidate => {
  const source = sourceDetailsFor(candidate);
  const fieldsSupported: ConfidenceField[] = ['venue', 'location'];
  if (candidate.kind === 'EVENT') fieldsSupported.push('startTime');
  if (candidate.kind === 'EVENT' && candidate.endsAt) fieldsSupported.push('endTime');
  if (candidate.kind !== 'EVENT' && candidate.isOpen !== undefined) fieldsSupported.push('openingStatus');
  if (candidate.kind === 'EVENT' && candidate.priceMin !== undefined) fieldsSupported.push('price');
  if (candidate.kind !== 'EVENT' && candidate.servesVegetarianFood !== undefined) fieldsSupported.push('dietaryAttributes');

  const evidence: ActivitySourceEvidence = {
    ...source,
    externalId: candidate.providerId,
    ...(candidate.sourceUrl ? { url: candidate.sourceUrl } : {}),
    retrievedAt,
    confidence: candidate.provider === 'mock' ? 0.5 : 0.9,
    fieldsSupported,
    ...(candidate.kind === 'EVENT' ? {
      fieldValues: {
        startTime: candidate.startsAt,
        ...(candidate.endsAt ? { endTime: candidate.endsAt } : {}),
      },
    } : {}),
  };
  const fieldConfidence: Partial<Record<ConfidenceField, FieldConfidence>> = {
    venue: { value: candidate.kind === 'EVENT' ? candidate.venueName ?? candidate.name : candidate.name, confidence: 0.9, sourceId: source.sourceId, verifiedAt: retrievedAt },
    location: { value: { latitude: candidate.latitude, longitude: candidate.longitude, address: candidate.address }, confidence: 0.95, sourceId: source.sourceId, verifiedAt: retrievedAt },
  };
  if (candidate.kind === 'EVENT') {
    fieldConfidence.startTime = { value: candidate.startsAt, confidence: 0.95, sourceId: source.sourceId, verifiedAt: retrievedAt };
    if (candidate.endsAt) fieldConfidence.endTime = { value: candidate.endsAt, confidence: 0.9, sourceId: source.sourceId, verifiedAt: retrievedAt };
    if (candidate.priceMin !== undefined) fieldConfidence.price = { value: { min: candidate.priceMin, max: candidate.priceMax, currency: candidate.currency }, confidence: 0.8, sourceId: source.sourceId, verifiedAt: retrievedAt };
  } else {
    if (candidate.isOpen !== undefined) fieldConfidence.openingStatus = { value: candidate.isOpen, confidence: 0.9, sourceId: source.sourceId, verifiedAt: retrievedAt };
    if (candidate.servesVegetarianFood !== undefined) fieldConfidence.dietaryAttributes = { value: { vegetarian: candidate.servesVegetarianFood }, confidence: 0.8, sourceId: source.sourceId, verifiedAt: retrievedAt };
  }

  return {
    activityId: candidate.id,
    ...(candidate.kind === 'EVENT' ? { eventOccurrenceId: candidate.id } : {}),
    kind: candidate.kind ?? 'PLACE',
    title: candidate.name,
    ...(candidate.description ? { description: candidate.description } : {}),
    ...(candidate.category ? { category: candidate.category } : {}),
    subcategories: [candidate.subCategory, candidate.primaryType, ...(candidate.types ?? [])]
      .filter((value): value is string => Boolean(value)),
    tags: [...candidate.tags],
    venueName: candidate.kind === 'EVENT' ? candidate.venueName : candidate.name,
    latitude: candidate.latitude,
    longitude: candidate.longitude,
    ...(candidate.address ? { address: candidate.address } : {}),
    ...(candidate.kind === 'EVENT' && candidate.timeZone ? { timeZone: candidate.timeZone } : {}),
    ...(candidate.kind === 'EVENT' ? { startsAt: candidate.startsAt } : {}),
    ...(candidate.kind === 'EVENT' && candidate.endsAt ? { endsAt: candidate.endsAt } : {}),
    ...(candidate.kind === 'EVENT' && candidate.attendanceMode ? { attendanceMode: candidate.attendanceMode } : {}),
    ...(candidate.kind === 'EVENT' && candidate.eventStatus ? { eventStatus: candidate.eventStatus } : {}),
    ...(candidate.kind !== 'EVENT' && candidate.isOpen !== undefined ? { openNow: candidate.isOpen } : {}),
    ...(candidate.kind === 'EVENT' && candidate.priceMin !== undefined ? { priceMin: candidate.priceMin } : {}),
    ...(candidate.kind === 'EVENT' && candidate.priceMax !== undefined ? { priceMax: candidate.priceMax } : {}),
    ...(candidate.kind === 'EVENT' && candidate.currency ? { currency: candidate.currency } : {}),
    ...(candidate.kind === 'EVENT' && candidate.ticketUrl ? { bookingUrl: candidate.ticketUrl } : {}),
    provenance: [evidence],
    fieldConfidence,
    sourceConfidence: evidence.confidence,
    freshness: { retrievedAt, lastVerifiedAt: retrievedAt },
    scarcity: scarcityFor(candidate),
    verificationStatus: candidate.provider === 'mock' ? 'PARTIALLY_VERIFIED' : 'VERIFIED',
    eligibilityStatus: candidate.provider === 'mock'
      ? 'NEEDS_VERIFICATION'
      : 'RECOMMENDATION_ELIGIBLE',
    legalUsageStatus: candidate.provider === 'mock' ? 'UNKNOWN' : 'APPROVED',
    webClassification: source.classification,
    recommendationCandidate: {
      ...candidate,
      tags: [...candidate.tags],
      ...(candidate.types ? { types: [...candidate.types] } : {}),
    },
  };
};

const recommendationIdentity = (candidate: DiscoveryCandidate): string =>
  `${candidate.provider}\u0000${candidate.providerId ?? candidate.id}`;

/**
 * Keeps the first canonical record acquired for a provider identity while a
 * decision session reuses or expands its normalized recommendation pool.
 */
export const retainActivityCandidates = (
  existing: readonly ActivityCandidate[],
  candidates: readonly DiscoveryCandidate[],
  retrievedAt: string,
): readonly ActivityCandidate[] => {
  const retained = new Map(existing.flatMap((candidate) => candidate.recommendationCandidate
    ? [[recommendationIdentity(candidate.recommendationCandidate), candidate] as const]
    : []));
  return candidates.map((candidate) => (
    retained.get(recommendationIdentity(candidate)) ?? normalizeDiscoveryCandidate(candidate, retrievedAt)
  ));
};

export const findActivityCandidate = (
  candidates: readonly ActivityCandidate[],
  selected: DiscoveryCandidate,
): ActivityCandidate | undefined => candidates.find((candidate) => (
  candidate.recommendationCandidate &&
  recommendationIdentity(candidate.recommendationCandidate) === recommendationIdentity(selected)
));

export const isRecommendationEligible = (
  candidate: ActivityCandidate,
): candidate is ActivityCandidate & { recommendationCandidate: DiscoveryCandidate } =>
  candidate.eligibilityStatus === 'RECOMMENDATION_ELIGIBLE' &&
  candidate.verificationStatus === 'VERIFIED' &&
  candidate.legalUsageStatus === 'APPROVED' &&
  Boolean(candidate.recommendationCandidate);
