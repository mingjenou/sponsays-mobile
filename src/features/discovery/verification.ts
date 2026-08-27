import type {
  ActivityCandidate,
  ConfidenceField,
  FieldConfidence,
} from './activityCandidate';
import type { SourceAuthority } from './sourceRegistry';

const FIELD_AUTHORITY: Record<ConfidenceField, readonly SourceAuthority[]> = {
  venue: ['OFFICIAL_VENUE', 'OFFICIAL_ORGANIZER', 'GOOGLE', 'TICKETING', 'TOURISM', 'TRUSTED_WEB', 'BLOG', 'SOCIAL', 'USER_GENERATED', 'UNKNOWN'],
  location: ['GOOGLE', 'OFFICIAL_VENUE', 'OFFICIAL_ORGANIZER', 'TICKETING', 'TOURISM', 'TRUSTED_WEB', 'BLOG', 'SOCIAL', 'USER_GENERATED', 'UNKNOWN'],
  startTime: ['OFFICIAL_ORGANIZER', 'OFFICIAL_VENUE', 'TICKETING', 'TOURISM', 'GOOGLE', 'TRUSTED_WEB', 'BLOG', 'SOCIAL', 'USER_GENERATED', 'UNKNOWN'],
  endTime: ['OFFICIAL_ORGANIZER', 'OFFICIAL_VENUE', 'TICKETING', 'TOURISM', 'GOOGLE', 'TRUSTED_WEB', 'BLOG', 'SOCIAL', 'USER_GENERATED', 'UNKNOWN'],
  availability: ['TICKETING', 'OFFICIAL_ORGANIZER', 'OFFICIAL_VENUE', 'TOURISM', 'GOOGLE', 'TRUSTED_WEB', 'BLOG', 'SOCIAL', 'USER_GENERATED', 'UNKNOWN'],
  price: ['OFFICIAL_ORGANIZER', 'TICKETING', 'OFFICIAL_VENUE', 'TOURISM', 'GOOGLE', 'TRUSTED_WEB', 'BLOG', 'SOCIAL', 'USER_GENERATED', 'UNKNOWN'],
  openingStatus: ['GOOGLE', 'OFFICIAL_VENUE', 'OFFICIAL_ORGANIZER', 'TOURISM', 'TICKETING', 'TRUSTED_WEB', 'BLOG', 'SOCIAL', 'USER_GENERATED', 'UNKNOWN'],
  dietaryAttributes: ['OFFICIAL_VENUE', 'GOOGLE', 'OFFICIAL_ORGANIZER', 'TOURISM', 'TRUSTED_WEB', 'BLOG', 'SOCIAL', 'USER_GENERATED', 'TICKETING', 'UNKNOWN'],
};

const authorityFor = (candidate: ActivityCandidate, sourceId: string): SourceAuthority =>
  candidate.provenance.find((evidence) => evidence.sourceId === sourceId)?.authority ?? 'UNKNOWN';

const authorityRank = (field: ConfidenceField, authority: SourceAuthority): number => {
  const index = FIELD_AUTHORITY[field].indexOf(authority);
  return index === -1 ? FIELD_AUTHORITY[field].length : index;
};

const equivalent = (left: unknown, right: unknown): boolean =>
  JSON.stringify(left) === JSON.stringify(right);

export const chooseFieldConfidence = (
  field: ConfidenceField,
  candidates: readonly ActivityCandidate[],
): FieldConfidence | undefined => {
  const values = candidates.flatMap((candidate) => {
    const fieldValue = candidate.fieldConfidence[field];
    return fieldValue ? [{ candidate, fieldValue }] : [];
  });
  values.sort((left, right) => {
    const authorityDifference = authorityRank(field, authorityFor(left.candidate, left.fieldValue.sourceId)) -
      authorityRank(field, authorityFor(right.candidate, right.fieldValue.sourceId));
    return authorityDifference || right.fieldValue.confidence - left.fieldValue.confidence;
  });
  const selected = values[0]?.fieldValue;
  if (!selected) return undefined;
  const corroborations = values.slice(1).filter(({ fieldValue }) => equivalent(fieldValue.value, selected.value)).length;
  return { ...selected, confidence: Math.min(1, selected.confidence + Math.min(0.1, corroborations * 0.05)) };
};

export interface VerificationEngine {
  merge(candidates: readonly ActivityCandidate[]): ActivityCandidate;
}

const candidateWithSource = (candidates: readonly ActivityCandidate[], sourceId: string | undefined): ActivityCandidate | undefined =>
  sourceId ? candidates.find((candidate) => candidate.provenance.some((evidence) => evidence.sourceId === sourceId)) : undefined;

const strongestCandidate = (candidates: readonly ActivityCandidate[]): ActivityCandidate =>
  [...candidates].sort((left, right) => (right.sourceConfidence ?? 0) - (left.sourceConfidence ?? 0))[0]!;

export const fieldAuthorityVerificationEngine: VerificationEngine = {
  merge(candidates) {
    if (candidates.length === 0) throw new Error('At least one activity candidate is required.');
    const base = strongestCandidate(candidates);
    const fields: Partial<Record<ConfidenceField, FieldConfidence>> = {};
    (Object.keys(FIELD_AUTHORITY) as ConfidenceField[]).forEach((field) => {
      const selected = chooseFieldConfidence(field, candidates);
      if (selected) fields[field] = selected;
    });
    const startOwner = candidateWithSource(candidates, fields.startTime?.sourceId);
    const endOwner = candidateWithSource(candidates, fields.endTime?.sourceId);
    const locationOwner = candidateWithSource(candidates, fields.location?.sourceId);
    const venueOwner = candidateWithSource(candidates, fields.venue?.sourceId);
    const priceOwner = candidateWithSource(candidates, fields.price?.sourceId);
    const openingOwner = candidateWithSource(candidates, fields.openingStatus?.sourceId);
    const authoritativeCancellation = candidates.some((candidate) =>
      candidate.eligibilityStatus === 'HARD_INVALID' && candidate.provenance.some((evidence) =>
        ['OFFICIAL_ORGANIZER', 'OFFICIAL_VENUE', 'TICKETING'].includes(evidence.authority)));
    const recommendationCandidate = candidates.find((candidate) => candidate.recommendationCandidate)?.recommendationCandidate;
    return {
      ...base,
      canonicalActivityId: base.canonicalActivityId ?? `canonical:${base.activityId ?? base.title.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      ...(venueOwner?.venueName ? { venueName: venueOwner.venueName } : {}),
      ...(locationOwner?.latitude !== undefined ? { latitude: locationOwner.latitude } : {}),
      ...(locationOwner?.longitude !== undefined ? { longitude: locationOwner.longitude } : {}),
      ...(locationOwner?.address ? { address: locationOwner.address } : {}),
      ...(startOwner?.startsAt ? { startsAt: startOwner.startsAt } : {}),
      ...(endOwner?.endsAt ? { endsAt: endOwner.endsAt } : {}),
      ...(priceOwner?.priceMin !== undefined ? { priceMin: priceOwner.priceMin } : {}),
      ...(priceOwner?.priceMax !== undefined ? { priceMax: priceOwner.priceMax } : {}),
      ...(priceOwner?.currency ? { currency: priceOwner.currency } : {}),
      ...(openingOwner?.openNow !== undefined ? { openNow: openingOwner.openNow } : {}),
      provenance: candidates.flatMap((candidate) => candidate.provenance)
        .filter((evidence, index, all) => all.findIndex((item) =>
          item.sourceId === evidence.sourceId && item.externalId === evidence.externalId &&
          JSON.stringify(item.fieldValues) === JSON.stringify(evidence.fieldValues)) === index),
      fieldConfidence: fields,
      sourceConfidence: Math.max(...candidates.map((candidate) => candidate.sourceConfidence ?? 0)),
      freshness: {
        retrievedAt: [...candidates].sort((left, right) =>
          Date.parse(right.freshness.retrievedAt) - Date.parse(left.freshness.retrievedAt))[0]!.freshness.retrievedAt,
        lastVerifiedAt: [...candidates].flatMap((candidate) => candidate.freshness.lastVerifiedAt ?? [])
          .sort((left, right) => Date.parse(right) - Date.parse(left))[0],
        sourceModifiedAt: [...candidates].flatMap((candidate) => candidate.freshness.sourceModifiedAt ?? [])
          .sort((left, right) => Date.parse(right) - Date.parse(left))[0],
      },
      verificationStatus: authoritativeCancellation ? 'REJECTED' : candidates.some((candidate) => candidate.verificationStatus === 'VERIFIED') ? 'VERIFIED' : base.verificationStatus,
      eligibilityStatus: authoritativeCancellation ? 'HARD_INVALID' : candidates.some((candidate) => candidate.eligibilityStatus === 'RECOMMENDATION_ELIGIBLE') ? 'RECOMMENDATION_ELIGIBLE' : base.eligibilityStatus,
      ...(recommendationCandidate ? { recommendationCandidate } : {}),
    };
  },
};

export const FIELD_AUTHORITY_ORDER = FIELD_AUTHORITY;
