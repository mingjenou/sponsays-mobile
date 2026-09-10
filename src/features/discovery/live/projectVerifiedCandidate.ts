import type { PlaceCandidate } from '@/src/types/place';
import {
  mergeEvidenceProvenance,
  mergeEvidenceLabels,
  mergeSourceAuthorities,
  parseCanonicalUtcTimestamp,
  validateCriticalEvidence,
  type EvidenceValidation,
  type VerifiedEvidence,
} from './evidence';
import type {
  EvidenceFieldName,
  EventAvailability,
  EventStatus,
  EventTiming,
  LiveDiscoveryEvidenceCandidate,
  OptionalCandidateEvidence,
  ProjectionContext,
  VerifiedCandidateProjection,
} from './types';

type ValidEvidence = VerifiedEvidence<unknown>;

const optionalValueIsValid = (
  field: keyof OptionalCandidateEvidence,
  value: unknown,
): boolean => {
  if (field === 'imageUrl') return typeof value === 'string' && value.trim().length > 0;
  if (typeof value !== 'number' || !Number.isFinite(value)) return false;
  if (field === 'rating') return value >= 0 && value <= 5;
  if (field === 'reviewCount') return Number.isInteger(value) && value >= 0;
  if (field === 'priceLevel') return Number.isInteger(value) && value >= 0 && value <= 4;
  if (field === 'distanceKm') return value >= 0;
  return value > 0;
};

const rejected = (
  validation: Extract<EvidenceValidation<unknown>, { kind: 'invalid' }>,
): VerifiedCandidateProjection => ({
  kind: 'rejected',
  reason: validation.reason,
  field: validation.field,
});

const validate = <T>(
  field: EvidenceFieldName,
  claims: Parameters<typeof validateCriticalEvidence<T>>[1],
  nowIso: string,
  verified: ValidEvidence[],
): EvidenceValidation<T> => {
  const result = validateCriticalEvidence(field, claims, nowIso);
  if (result.kind === 'valid') verified.push(result.evidence);
  return result;
};

const optionalProjection = (
  evidence: OptionalCandidateEvidence,
  nowIso: string,
  verified: ValidEvidence[],
):
  | { kind: 'valid'; fields: Partial<PlaceCandidate> }
  | { kind: 'invalid'; result: VerifiedCandidateProjection } => {
  const fields: Partial<PlaceCandidate> = {};
  const keys = [
    'rating',
    'reviewCount',
    'priceLevel',
    'distanceKm',
    'estimatedDurationMinutes',
    'imageUrl',
  ] as const;

  for (const key of keys) {
    const claims = evidence[key];
    if (claims === undefined) continue;
    const result = validate<unknown>(key, claims, nowIso, verified);
    if (result.kind === 'invalid') return { kind: 'invalid', result: rejected(result) };
    const value = result.evidence.value;
    if (!optionalValueIsValid(key, value)) {
      return {
        kind: 'invalid',
        result: { kind: 'rejected', reason: 'invalid_evidence', field: key },
      };
    }
    Object.assign(fields, { [key]: result.evidence.value });
  }

  return { kind: 'valid', fields };
};

const validCoordinates = (latitude: number, longitude: number): boolean =>
  Number.isFinite(latitude) &&
  latitude >= -90 &&
  latitude <= 90 &&
  Number.isFinite(longitude) &&
  longitude >= -180 &&
  longitude <= 180;

const minutesBetween = (timing: EventTiming): number | undefined => {
  const startsAt = parseCanonicalUtcTimestamp(timing.startsAtIso);
  const endsAt = parseCanonicalUtcTimestamp(timing.endsAtIso);
  if (startsAt === undefined || endsAt === undefined || startsAt >= endsAt) return undefined;
  return Math.round((endsAt - startsAt) / 60_000);
};

const isIanaTimeZone = (value: string): boolean => {
  if (!/^[A-Za-z_]+(?:\/[A-Za-z0-9._+-]+)+$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en-AU', { timeZone: value }).format(0);
    return true;
  } catch {
    return false;
  }
};

const eventIsAvailable = (availability: EventAvailability, status: EventStatus): boolean =>
  (availability === 'available' || availability === 'limited') && status === 'scheduled';

const eventValuesAreKnown = (availability: unknown, status: unknown): boolean =>
  ['available', 'limited', 'sold_out', 'unavailable', 'unknown'].includes(
    availability as string,
  ) && ['scheduled', 'postponed', 'cancelled', 'completed'].includes(status as string);

export const projectVerifiedCandidate = (
  record: LiveDiscoveryEvidenceCandidate,
  context: ProjectionContext,
): VerifiedCandidateProjection => {
  const verified: ValidEvidence[] = [];
  const identityField = record.kind === 'place' ? 'placeIdentity' : 'occurrenceIdentity';
  const identityClaims =
    record.kind === 'place' ? record.placeIdentity : record.occurrenceIdentity;
  const identity = validate(identityField, identityClaims, context.nowIso, verified);
  if (identity.kind === 'invalid') return rejected(identity);
  if (context.expectedIdentity !== undefined && context.expectedIdentity !== identity.evidence.value) {
    return { kind: 'rejected', reason: 'identity_changed', field: identityField };
  }

  const name = validate('name', record.name, context.nowIso, verified);
  if (name.kind === 'invalid') return rejected(name);
  const category = validate('category', record.category, context.nowIso, verified);
  if (category.kind === 'invalid') return rejected(category);
  const location = validate('location', record.location, context.nowIso, verified);
  if (location.kind === 'invalid') return rejected(location);
  const address = validate('address', record.address, context.nowIso, verified);
  if (address.kind === 'invalid') return rejected(address);
  const tags = validate('tags', record.tags, context.nowIso, verified);
  if (tags.kind === 'invalid') return rejected(tags);

  if (
    typeof identity.evidence.value !== 'string' ||
    typeof name.evidence.value !== 'string' ||
    typeof category.evidence.value !== 'string' ||
    !location.evidence.value ||
    typeof location.evidence.value !== 'object' ||
    typeof location.evidence.value.latitude !== 'number' ||
    typeof location.evidence.value.longitude !== 'number' ||
    typeof address.evidence.value !== 'string' ||
    !Array.isArray(tags.evidence.value) ||
    !tags.evidence.value.every((tag) => typeof tag === 'string') ||
    !identity.evidence.value.trim() ||
    !name.evidence.value.trim() ||
    !category.evidence.value.trim() ||
    !address.evidence.value.trim() ||
    tags.evidence.value.some((tag) => !tag.trim()) ||
    !validCoordinates(location.evidence.value.latitude, location.evidence.value.longitude)
  ) {
    return { kind: 'rejected', reason: 'invalid_evidence' };
  }

  let eventDurationMinutes: number | undefined;
  if (record.kind === 'place') {
    const availability = validate('availability', record.availability, context.nowIso, verified);
    if (availability.kind === 'invalid') return rejected(availability);
    if (typeof availability.evidence.value !== 'boolean') {
      return { kind: 'rejected', reason: 'invalid_evidence', field: 'availability' };
    }
    if (availability.evidence.value !== true) {
      return { kind: 'rejected', reason: 'unavailable', field: 'availability' };
    }
  } else {
    const availability = validate('availability', record.availability, context.nowIso, verified);
    if (availability.kind === 'invalid') return rejected(availability);
    const eventIdentity = validate(
      'eventIdentity',
      record.eventIdentity,
      context.nowIso,
      verified,
    );
    if (eventIdentity.kind === 'invalid') return rejected(eventIdentity);
    const venueIdentity = validate(
      'venueIdentity',
      record.venueIdentity,
      context.nowIso,
      verified,
    );
    if (venueIdentity.kind === 'invalid') return rejected(venueIdentity);
    const timing = validate('timing', record.timing, context.nowIso, verified);
    if (timing.kind === 'invalid') return rejected(timing);
    const status = validate('status', record.status, context.nowIso, verified);
    if (status.kind === 'invalid') return rejected(status);

    if (
      typeof eventIdentity.evidence.value !== 'string' ||
      !eventIdentity.evidence.value.trim()
    ) {
      return { kind: 'rejected', reason: 'invalid_evidence', field: 'eventIdentity' };
    }
    if (
      typeof venueIdentity.evidence.value !== 'string' ||
      !venueIdentity.evidence.value.trim()
    ) {
      return { kind: 'rejected', reason: 'invalid_evidence', field: 'venueIdentity' };
    }
    if (
      !timing.evidence.value ||
      typeof timing.evidence.value !== 'object' ||
      typeof timing.evidence.value.startsAtIso !== 'string' ||
      typeof timing.evidence.value.endsAtIso !== 'string' ||
      typeof timing.evidence.value.timeZone !== 'string' ||
      !timing.evidence.value.timeZone.trim() ||
      !isIanaTimeZone(timing.evidence.value.timeZone)
    ) {
      return { kind: 'rejected', reason: 'invalid_evidence', field: 'timing' };
    }
    if (!eventValuesAreKnown(availability.evidence.value, status.evidence.value)) {
      return { kind: 'rejected', reason: 'invalid_evidence', field: 'availability' };
    }

    eventDurationMinutes = minutesBetween(timing.evidence.value);
    const endsAt = parseCanonicalUtcTimestamp(timing.evidence.value.endsAtIso);
    const now = parseCanonicalUtcTimestamp(context.nowIso);
    if (
      eventDurationMinutes === undefined ||
      endsAt === undefined ||
      now === undefined
    ) {
      return { kind: 'rejected', reason: 'invalid_evidence', field: 'timing' };
    }
    if (
      !eventIsAvailable(availability.evidence.value, status.evidence.value) ||
      endsAt <= now
    ) {
      return { kind: 'rejected', reason: 'unavailable', field: 'availability' };
    }
  }

  const optional = optionalProjection(record, context.nowIso, verified);
  if (optional.kind === 'invalid') return optional.result;

  const evidenceLabel = mergeEvidenceLabels(verified);
  if (!evidenceLabel) return { kind: 'rejected', reason: 'mixed_evidence_labels' };

  const candidate: PlaceCandidate = {
    id: identity.evidence.value,
    name: name.evidence.value,
    category: category.evidence.value,
    latitude: location.evidence.value.latitude,
    longitude: location.evidence.value.longitude,
    address: address.evidence.value,
    tags: [...tags.evidence.value],
    ...optional.fields,
  };
  if (record.kind === 'place') {
    candidate.isOpen = true;
  } else if (candidate.estimatedDurationMinutes === undefined) {
    candidate.estimatedDurationMinutes = eventDurationMinutes;
  }

  return Object.freeze({
    kind: 'accepted',
    candidate,
    evidenceLabel,
    recordKind: record.kind,
    sourceRecordId: record.recordId,
    identity: identity.evidence.value,
    sourceAuthorities: mergeSourceAuthorities(verified),
    evidence: mergeEvidenceProvenance(verified),
  });
};
