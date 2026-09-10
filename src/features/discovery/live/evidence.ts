import type {
  CriticalEvidence,
  EvidenceFieldName,
  EvidenceLabel,
  EvidenceRejectionReason,
  EvidenceSource,
  FactualConfidence,
  SourceAuthority,
  VerifiedFieldEvidence,
} from './types';

export interface VerifiedEvidence<T> {
  value: T;
  label: EvidenceLabel;
  sourceAuthorities: readonly SourceAuthority[];
  provenance: readonly VerifiedFieldEvidence[];
}

export type EvidenceValidation<T> =
  | { kind: 'valid'; evidence: VerifiedEvidence<T> }
  | { kind: 'invalid'; reason: EvidenceRejectionReason; field: EvidenceFieldName };

const invalid = <T>(
  field: EvidenceFieldName,
  reason: EvidenceRejectionReason,
): EvidenceValidation<T> => ({ kind: 'invalid', field, reason });

export const parseCanonicalUtcTimestamp = (value: string): number | undefined => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return undefined;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return undefined;
  const normalizedInput = value.replace('.000Z', 'Z');
  const normalizedParsed = new Date(timestamp).toISOString().replace('.000Z', 'Z');
  return normalizedInput === normalizedParsed ? timestamp : undefined;
};

const stableSerialize = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, entry]) => `${JSON.stringify(key)}:${stableSerialize(entry)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
};

const sourceIsConsistent = (source: unknown): source is EvidenceSource => {
  if (!source || typeof source !== 'object') return false;
  const candidate = source as Partial<EvidenceSource>;
  if (typeof candidate.sourceId !== 'string' || !candidate.sourceId.trim()) return false;
  if (candidate.kind === 'mock') return candidate.authority === 'fixture';
  if (candidate.kind === 'ai_generated') return candidate.authority === 'none';
  if (candidate.kind !== 'live') return false;
  const authority: string | undefined = candidate.authority;
  return ['official', 'licensed', 'aggregator', 'community'].includes(authority ?? '');
};

export const validateCriticalEvidence = <T>(
  field: EvidenceFieldName,
  claims: CriticalEvidence<T> | undefined,
  nowIso: string,
): EvidenceValidation<T> => {
  if (!Array.isArray(claims) || claims.length === 0) return invalid(field, 'missing_evidence');

  const now = parseCanonicalUtcTimestamp(nowIso);
  if (now === undefined) return invalid(field, 'invalid_evidence');

  const labels = new Set<EvidenceLabel>();
  const authorities = new Set<SourceAuthority>();
  const values = new Set<string>();

  for (const claim of claims) {
    if (
      !claim ||
      typeof claim !== 'object' ||
      !('value' in claim) ||
      claim.value === undefined ||
      !sourceIsConsistent(claim.source)
    ) {
      return invalid(field, 'invalid_evidence');
    }
    if (claim.source.kind === 'ai_generated') return invalid(field, 'ai_generated_evidence');
    if (claim.confidence === 'low') return invalid(field, 'insufficient_confidence');
    if (claim.confidence !== 'medium' && claim.confidence !== 'high') {
      return invalid(field, 'invalid_evidence');
    }

    const retrievedAt = parseCanonicalUtcTimestamp(claim.retrievedAtIso);
    const verifiedAt = parseCanonicalUtcTimestamp(claim.verifiedAtIso);
    const expiresAt = parseCanonicalUtcTimestamp(claim.expiresAtIso);
    if (
      retrievedAt === undefined ||
      verifiedAt === undefined ||
      expiresAt === undefined ||
      retrievedAt > verifiedAt ||
      verifiedAt > now ||
      verifiedAt >= expiresAt
    ) {
      return invalid(field, 'invalid_evidence');
    }
    if (expiresAt <= now) return invalid(field, 'stale_evidence');

    labels.add(claim.source.kind);
    authorities.add(claim.source.authority);
    values.add(stableSerialize(claim.value));
  }

  if (labels.size !== 1) return invalid(field, 'mixed_evidence_labels');
  if (values.size !== 1) return invalid(field, 'conflicting_evidence');

  return {
    kind: 'valid',
    evidence: {
      value: claims[0]!.value,
      label: [...labels][0]!,
      sourceAuthorities: [...authorities].sort(),
      provenance: Object.freeze(
        claims.map((claim) =>
          Object.freeze({
            field,
            sourceId: claim.source.sourceId,
            evidenceLabel: claim.source.kind as EvidenceLabel,
            authority: claim.source.authority,
            retrievedAtIso: claim.retrievedAtIso,
            verifiedAtIso: claim.verifiedAtIso,
            expiresAtIso: claim.expiresAtIso,
            confidence: claim.confidence as FactualConfidence,
          }),
        ),
      ),
    },
  };
};

export const mergeEvidenceLabels = (
  evidence: readonly VerifiedEvidence<unknown>[],
): EvidenceLabel | undefined => {
  const labels = new Set(evidence.map((entry) => entry.label));
  return labels.size === 1 ? [...labels][0] : undefined;
};

export const mergeSourceAuthorities = (
  evidence: readonly VerifiedEvidence<unknown>[],
): readonly SourceAuthority[] =>
  Object.freeze([...new Set(evidence.flatMap((entry) => entry.sourceAuthorities))].sort());

export const mergeEvidenceProvenance = (
  evidence: readonly VerifiedEvidence<unknown>[],
): readonly VerifiedFieldEvidence[] =>
  Object.freeze(evidence.flatMap((entry) => entry.provenance));
