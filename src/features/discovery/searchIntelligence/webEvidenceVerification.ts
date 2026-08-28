import type { ActivityCandidate } from '../activityCandidate';
import {
  entityResolution,
  type EntityResolution,
} from '../entityResolution';
import {
  createSourceRegistry,
  mvpSourceRegistry,
  type LegalUsageStatus,
  type SourceAuthority,
  type SourceDefinition,
  type SourceRegistry,
} from '../sourceRegistry';
import { schemaOrgEventParser } from '../structuredEvent';
import { fieldAuthorityVerificationEngine } from '../verification';
import {
  candidateNeedsCurrentStateVerification,
  requiresLiveVerification,
} from './currentStateVerification';
import {
  validateTemporalConsistency,
  type TemporalConsistencyResult,
} from './temporalConsistency';
import type {
  DiscoverySearchIntent,
  ResolvedTimeWindow,
  SearchFreshnessPolicy,
} from './types';
import type { WebStructuredSourceInspection } from './webSearchGateway';

export type WebEvidenceVerificationStatus =
  | 'VERIFIED'
  | 'PARTIALLY_VERIFIED'
  | 'CONFLICT'
  | 'OUTSIDE_WINDOW'
  | 'INSUFFICIENT_EVIDENCE'
  | 'CANCELLED'
  | 'SOURCE_NOT_APPROVED'
  | 'INSPECTION_FAILED';

export interface VerifiedWebEvidence {
  readonly candidate: ActivityCandidate;
  readonly temporalConsistency: TemporalConsistencyResult;
  readonly verificationStatus: WebEvidenceVerificationStatus;
  readonly needsCurrentStateVerification: boolean;
}

export interface WebEvidenceVerificationResult {
  readonly extractedCandidates: readonly ActivityCandidate[];
  readonly canonicalCandidates: readonly ActivityCandidate[];
  readonly evidence: readonly VerifiedWebEvidence[];
  readonly pageOutcomes: readonly {
    readonly sourceDomain: string;
    readonly sourceUrl: string;
    readonly sourceAuthority: SourceAuthority;
    readonly legalUsageStatus: LegalUsageStatus;
    readonly inspectionStatus: WebStructuredSourceInspection['status'];
    readonly structuredEventCount: number;
    readonly sourceVerificationStatus: WebEvidenceVerificationStatus;
  }[];
  readonly diagnostics: {
    readonly inspectionAttemptedCount: number;
    readonly inspectionSuccessCount: number;
    readonly structuredEventCount: number;
    readonly sourceNotApprovedCount: number;
    readonly temporalConsistentCount: number;
    readonly temporalConflictCount: number;
    readonly outsideWindowCount: number;
    readonly cancelledCount: number;
    readonly verifiedCount: number;
    readonly partiallyVerifiedCount: number;
  };
}

export interface VerifyWebEvidenceInput {
  readonly inspections: readonly WebStructuredSourceInspection[];
  readonly timeWindows: readonly ResolvedTimeWindow[];
  readonly freshnessPolicy: SearchFreshnessPolicy;
  readonly discoveryIntents: readonly DiscoverySearchIntent[];
  readonly originalQuery: string;
  readonly sourceRegistry?: SourceRegistry;
  readonly entityResolver?: EntityResolution;
  readonly now?: Date;
}

const normalizedDomain = (value: string): string =>
  value.toLocaleLowerCase().replace(/^www\./, '').replace(/\.+$/, '');

const domainMatches = (registered: string | undefined, discovered: string): boolean => {
  if (!registered) return false;
  const expected = normalizedDomain(registered);
  const actual = normalizedDomain(discovered);
  return actual === expected || actual.endsWith(`.${expected}`);
};

export const sourceDefinitionForWebEvidence = (
  sourceDomain: string,
  registry: SourceRegistry = mvpSourceRegistry,
): SourceDefinition => {
  const registered = registry.sources.find((source) =>
    source.enabled &&
    (source.accessMethod === 'STRUCTURED_WEB' || source.accessMethod === 'OFFICIAL_WEBSITE') &&
    domainMatches(source.domain, sourceDomain));
  if (registered) return registered;
  const domain = normalizedDomain(sourceDomain).slice(0, 253);
  return {
    id: `web:${domain}`,
    name: domain,
    domain,
    sourceType: 'WEB_DISCOVERY',
    categories: ['events'],
    accessMethod: 'STRUCTURED_WEB',
    authority: 'UNKNOWN',
    enabled: true,
    priority: 10,
    parser: 'schema.org/Event',
    reliability: 0.4,
    legalUsageStatus: 'UNKNOWN',
  };
};

const cancelled = (candidate: ActivityCandidate): boolean =>
  candidate.eligibilityStatus === 'HARD_INVALID' || candidate.verificationStatus === 'REJECTED' ||
  Boolean(candidate.eventStatus && /cancelled|canceled/i.test(candidate.eventStatus));

const verificationOutcome = (
  candidate: ActivityCandidate,
  temporal: TemporalConsistencyResult,
  needsCurrentStateVerification: boolean,
): WebEvidenceVerificationStatus => {
  if (cancelled(candidate)) return 'CANCELLED';
  if (temporal.status === 'CONFLICT') return 'CONFLICT';
  if (temporal.status === 'OUTSIDE_REQUEST_WINDOW') return 'OUTSIDE_WINDOW';
  if (temporal.status === 'INSUFFICIENT_EVIDENCE') return 'INSUFFICIENT_EVIDENCE';
  if (candidate.legalUsageStatus !== 'APPROVED') return 'SOURCE_NOT_APPROVED';
  if (candidate.verificationStatus === 'VERIFIED' &&
    candidate.eligibilityStatus === 'RECOMMENDATION_ELIGIBLE' &&
    candidate.legalUsageStatus === 'APPROVED' &&
    !needsCurrentStateVerification) return 'VERIFIED';
  return 'PARTIALLY_VERIFIED';
};

export const verifyExtractedWebEvidence = ({
  inspections,
  timeWindows,
  freshnessPolicy,
  discoveryIntents,
  originalQuery,
  sourceRegistry = mvpSourceRegistry,
  entityResolver = entityResolution,
  now = new Date(),
}: VerifyWebEvidenceInput): WebEvidenceVerificationResult => {
  const extractedCandidates = inspections.flatMap((inspection) => {
    if (inspection.status !== 'INSPECTED') return [];
    const source = sourceDefinitionForWebEvidence(inspection.sourceDomain, sourceRegistry);
    return inspection.structuredEvents.flatMap((payload) => schemaOrgEventParser.parse(payload, {
      source,
      sourceUrl: inspection.sourceUrl,
      retrievedAt: inspection.retrievedAt,
    }));
  });
  const canonicalCandidates = entityResolver.resolve(extractedCandidates);
  const liveVerificationRequired = requiresLiveVerification(
    discoveryIntents,
    freshnessPolicy,
    originalQuery,
  );
  const effectivePolicy = liveVerificationRequired
    ? { ...freshnessPolicy, requiresLiveVerification: true }
    : freshnessPolicy;
  const evidence = canonicalCandidates.map((candidate) => {
    const temporalConsistency = validateTemporalConsistency(candidate, timeWindows);
    const needsCurrentStateVerification = candidateNeedsCurrentStateVerification(
      candidate,
      effectivePolicy,
      now,
    );
    return {
      candidate,
      temporalConsistency,
      needsCurrentStateVerification,
      verificationStatus: verificationOutcome(
        candidate,
        temporalConsistency,
        needsCurrentStateVerification,
      ),
    };
  });
  const pageOutcomes = inspections.map((inspection) => {
    const source = sourceDefinitionForWebEvidence(inspection.sourceDomain, sourceRegistry);
    const matching = evidence.filter(({ candidate }) => candidate.provenance.some(({ url }) =>
      url === inspection.sourceUrl));
    const sourceVerificationStatus = inspection.status === 'NO_STRUCTURED_EVENT'
      ? 'INSUFFICIENT_EVIDENCE'
      : inspection.status !== 'INSPECTED'
        ? 'INSPECTION_FAILED'
        : source.legalUsageStatus !== 'APPROVED'
          ? 'SOURCE_NOT_APPROVED'
          : matching[0]?.verificationStatus ?? 'INSUFFICIENT_EVIDENCE';
    return {
      sourceDomain: inspection.sourceDomain,
      sourceUrl: inspection.sourceUrl,
      sourceAuthority: source.authority,
      legalUsageStatus: source.legalUsageStatus,
      inspectionStatus: inspection.status,
      structuredEventCount: inspection.structuredEvents.length,
      sourceVerificationStatus,
    } as const;
  });
  const sourceNotApprovedPages = new Set(pageOutcomes
    .filter(({ inspectionStatus, structuredEventCount, legalUsageStatus }) =>
      inspectionStatus === 'INSPECTED' && structuredEventCount > 0 && legalUsageStatus !== 'APPROVED')
    .map(({ sourceUrl }) => sourceUrl));
  return {
    extractedCandidates,
    canonicalCandidates,
    evidence,
    pageOutcomes,
    diagnostics: {
      inspectionAttemptedCount: inspections.length,
      inspectionSuccessCount: inspections.filter(({ status }) =>
        status === 'INSPECTED' || status === 'NO_STRUCTURED_EVENT').length,
      structuredEventCount: extractedCandidates.length,
      sourceNotApprovedCount: sourceNotApprovedPages.size,
      temporalConsistentCount: evidence.filter(({ temporalConsistency }) =>
        temporalConsistency.status === 'CONSISTENT').length,
      temporalConflictCount: evidence.filter(({ verificationStatus }) =>
        verificationStatus === 'CONFLICT').length,
      outsideWindowCount: evidence.filter(({ verificationStatus }) =>
        verificationStatus === 'OUTSIDE_WINDOW').length,
      cancelledCount: evidence.filter(({ verificationStatus }) =>
        verificationStatus === 'CANCELLED').length,
      verifiedCount: evidence.filter(({ verificationStatus }) =>
        verificationStatus === 'VERIFIED').length,
      partiallyVerifiedCount: evidence.filter(({ verificationStatus }) =>
        verificationStatus === 'PARTIALLY_VERIFIED').length,
    },
  };
};

/** Test/helper registry factory that keeps source policy explicit and local. */
export const createWebEvidenceSourceRegistry = (
  sources: readonly SourceDefinition[],
): SourceRegistry => createSourceRegistry(sources);

// Re-exporting the authority seam makes its reuse explicit without creating a second verifier.
export const webEvidenceFieldAuthorityVerificationEngine = fieldAuthorityVerificationEngine;
