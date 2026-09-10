import type { PlaceCandidate } from '@/src/types/place';

export type FactualConfidence = 'high' | 'medium' | 'low';

export type SourceAuthority =
  | 'official'
  | 'licensed'
  | 'aggregator'
  | 'community'
  | 'fixture'
  | 'none';

export type EvidenceSource =
  | {
      kind: 'live';
      sourceId: string;
      authority: Exclude<SourceAuthority, 'fixture' | 'none'>;
    }
  | {
      kind: 'mock';
      sourceId: string;
      authority: 'fixture';
    }
  | {
      kind: 'ai_generated';
      sourceId: string;
      authority: 'none';
    };

export interface EvidenceClaim<T> {
  value: T;
  source: EvidenceSource;
  retrievedAtIso: string;
  verifiedAtIso: string;
  expiresAtIso: string;
  confidence: FactualConfidence;
}

export type CriticalEvidence<T> = readonly EvidenceClaim<T>[];

export interface CandidateLocation {
  latitude: number;
  longitude: number;
}

export interface EventTiming {
  startsAtIso: string;
  endsAtIso: string;
  timeZone: string;
}

export type EventAvailability =
  | 'available'
  | 'limited'
  | 'sold_out'
  | 'unavailable'
  | 'unknown';

export type EventStatus = 'scheduled' | 'postponed' | 'cancelled' | 'completed';

export interface OptionalCandidateEvidence {
  rating?: CriticalEvidence<number>;
  reviewCount?: CriticalEvidence<number>;
  priceLevel?: CriticalEvidence<number>;
  distanceKm?: CriticalEvidence<number>;
  estimatedDurationMinutes?: CriticalEvidence<number>;
  imageUrl?: CriticalEvidence<string>;
}

interface SharedCandidateEvidence extends OptionalCandidateEvidence {
  recordId: string;
  name: CriticalEvidence<string>;
  category: CriticalEvidence<string>;
  location: CriticalEvidence<CandidateLocation>;
  address: CriticalEvidence<string>;
  tags: CriticalEvidence<readonly string[]>;
}

export interface PlaceEvidenceCandidate extends SharedCandidateEvidence {
  kind: 'place';
  placeIdentity: CriticalEvidence<string>;
  availability: CriticalEvidence<boolean>;
}

export interface EventOccurrenceEvidenceCandidate extends SharedCandidateEvidence {
  kind: 'event_occurrence';
  eventIdentity: CriticalEvidence<string>;
  occurrenceIdentity: CriticalEvidence<string>;
  venueIdentity: CriticalEvidence<string>;
  timing: CriticalEvidence<EventTiming>;
  availability: CriticalEvidence<EventAvailability>;
  status: CriticalEvidence<EventStatus>;
}

export type LiveDiscoveryEvidenceCandidate =
  | PlaceEvidenceCandidate
  | EventOccurrenceEvidenceCandidate;

export type EvidenceLabel = 'live' | 'mock';

export interface VerifiedFieldEvidence {
  readonly field: EvidenceFieldName;
  readonly sourceId: string;
  readonly evidenceLabel: EvidenceLabel;
  readonly authority: SourceAuthority;
  readonly retrievedAtIso: string;
  readonly verifiedAtIso: string;
  readonly expiresAtIso: string;
  readonly confidence: FactualConfidence;
}

export type EvidenceFieldName =
  | 'placeIdentity'
  | 'eventIdentity'
  | 'occurrenceIdentity'
  | 'venueIdentity'
  | 'name'
  | 'category'
  | 'location'
  | 'address'
  | 'tags'
  | 'availability'
  | 'timing'
  | 'status'
  | keyof OptionalCandidateEvidence;

export type EvidenceRejectionReason =
  | 'ai_generated_evidence'
  | 'conflicting_evidence'
  | 'identity_changed'
  | 'insufficient_confidence'
  | 'invalid_evidence'
  | 'missing_evidence'
  | 'mixed_evidence_labels'
  | 'stale_evidence'
  | 'unavailable';

export interface ProjectionContext {
  nowIso: string;
  expectedIdentity?: string;
}

export type VerifiedCandidateProjection =
  | {
      readonly kind: 'accepted';
      readonly candidate: PlaceCandidate;
      readonly evidenceLabel: EvidenceLabel;
      readonly recordKind: LiveDiscoveryEvidenceCandidate['kind'];
      readonly sourceRecordId: string;
      readonly identity: string;
      readonly sourceAuthorities: readonly SourceAuthority[];
      readonly evidence: readonly VerifiedFieldEvidence[];
    }
  | {
      readonly kind: 'rejected';
      readonly reason: EvidenceRejectionReason;
      readonly field?: EvidenceFieldName;
    };
