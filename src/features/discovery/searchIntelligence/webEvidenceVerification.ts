import type { ActivityCandidate } from '../activityCandidate';
import type { DiscoveryCoarseLocality } from '../types';
import {
  entityResolution,
  type EntityResolution,
} from '../entityResolution';
import {
  classifyWebSource,
  createSourceRegistry,
  mvpSourceRegistry,
  type LegalUsageStatus,
  type SourceAuthority,
  type SourceDefinition,
  type SourceRegistry,
  type WebSourceClassification,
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
import type { WebSearchLead, WebStructuredSourceInspection } from './webSearchGateway';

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
  /** One non-recommendable ActivityCandidate for every returned search page. */
  readonly discoveredPageCandidates: readonly ActivityCandidate[];
  readonly extractedCandidates: readonly ActivityCandidate[];
  readonly canonicalCandidates: readonly ActivityCandidate[];
  readonly evidence: readonly VerifiedWebEvidence[];
  readonly pageOutcomes: readonly {
    readonly sourceDomain: string;
    readonly sourceUrl: string;
    readonly sourceAuthority: SourceAuthority;
    readonly sourceClassification: WebSourceClassification;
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
    readonly pageClassificationCounts: Readonly<Record<WebSourceClassification, number>>;
  };
}

export interface VerifyWebEvidenceInput {
  readonly inspections: readonly WebStructuredSourceInspection[];
  readonly leads?: readonly WebSearchLead[];
  readonly timeWindows: readonly ResolvedTimeWindow[];
  readonly freshnessPolicy: SearchFreshnessPolicy;
  readonly discoveryIntents: readonly DiscoverySearchIntent[];
  readonly originalQuery: string;
  readonly sourceRegistry?: SourceRegistry;
  readonly coarseLocality?: DiscoveryCoarseLocality;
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

const sourceMatchesLocality = (
  source: SourceDefinition,
  locality: DiscoveryCoarseLocality | undefined,
): boolean => (
  (!source.country || source.country.toLocaleUpperCase() === locality?.countryCode?.toLocaleUpperCase()) &&
  (!source.region || source.region.toLocaleLowerCase() === locality?.regionLabel?.toLocaleLowerCase()) &&
  (!source.city || source.city.toLocaleLowerCase() === locality?.localityLabel?.toLocaleLowerCase())
);

export const sourceDefinitionForWebEvidence = (
  sourceDomain: string,
  registry: SourceRegistry = mvpSourceRegistry,
  locality?: DiscoveryCoarseLocality,
): SourceDefinition => {
  const registered = registry.sources.find((source) =>
    source.enabled &&
    sourceMatchesLocality(source, locality) &&
    (source.accessMethod === 'STRUCTURED_WEB' || source.accessMethod === 'OFFICIAL_WEBSITE' ||
      source.accessMethod === 'SOCIAL_SIGNAL') &&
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
    webClassification: 'DISCOVERY_ONLY',
  };
};

const stablePageIdentity = (value: string): string => {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return `web-page:${(hash >>> 0).toString(16).padStart(8, '0')}`;
};

/**
 * Search results are useful leads, but search snippets do not establish event
 * facts. Each page becomes a canonical-domain ActivityCandidate that remains
 * discovery-only until inspected evidence passes the stronger policy below.
 */
export const createDiscoveredPageCandidate = (
  lead: WebSearchLead,
  registry: SourceRegistry = mvpSourceRegistry,
  locality?: DiscoveryCoarseLocality,
): ActivityCandidate => {
  const source = sourceDefinitionForWebEvidence(lead.sourceDomain, registry, locality);
  const classification = classifyWebSource(source);
  const evidence = {
    sourceId: source.id,
    sourceType: source.sourceType,
    sourceName: source.name,
    authority: source.authority,
    classification,
    url: lead.url,
    retrievedAt: lead.retrievedAt,
    ...(lead.publishedAt ? { publishedAt: lead.publishedAt } : {}),
    confidence: classification === 'SIGNAL_ONLY' ? 0.2 : classification === 'DISCOVERY_ONLY' ? 0.35 : 0.55,
    fieldsSupported: [],
  } as const;
  return {
    activityId: stablePageIdentity(lead.url),
    kind: 'ACTIVITY',
    title: lead.title,
    category: 'Web discovery lead',
    subcategories: [],
    tags: classification === 'SIGNAL_ONLY' ? ['signal-only'] : ['web-discovery-lead'],
    provenance: [evidence],
    fieldConfidence: {},
    sourceConfidence: evidence.confidence,
    freshness: { retrievedAt: lead.retrievedAt },
    scarcity: 'UNKNOWN',
    verificationStatus: 'DISCOVERY_ONLY',
    eligibilityStatus: 'DISCOVERY_ONLY',
    legalUsageStatus: source.legalUsageStatus,
    webClassification: classification,
  };
};

const hasEssentialEventFacts = (candidate: ActivityCandidate): boolean =>
  candidate.kind === 'EVENT' && Boolean(candidate.startsAt && candidate.venueName) &&
  candidate.latitude !== undefined && candidate.longitude !== undefined;

const promoteCorroboratedCandidate = (
  candidate: ActivityCandidate,
  registry: SourceRegistry,
): ActivityCandidate => {
  if (candidate.verificationStatus === 'REJECTED' || candidate.eligibilityStatus === 'HARD_INVALID' ||
    candidate.verificationStatus === 'VERIFIED' || !hasEssentialEventFacts(candidate)) return candidate;
  const independentSources = new Set(candidate.provenance.flatMap((evidence) => {
    const source = registry.get(evidence.sourceId);
    const classification = evidence.classification ?? (source ? classifyWebSource(source) : 'DISCOVERY_ONLY');
    const supportsEssentialFacts = ['venue', 'location', 'startTime'].every((field) =>
      evidence.fieldsSupported.includes(field as 'venue' | 'location' | 'startTime'));
    return source?.enabled && source.legalUsageStatus === 'APPROVED' &&
      source.allowedUses?.includes('STRUCTURED_EVENT_FACTS') &&
      classification === 'CORROBORATED' && supportsEssentialFacts
      ? [source.id]
      : [];
  }));
  if (independentSources.size < 2) return candidate;
  return {
    ...candidate,
    verificationStatus: 'VERIFIED',
    eligibilityStatus: 'RECOMMENDATION_ELIGIBLE',
    legalUsageStatus: 'APPROVED',
    webClassification: 'CORROBORATED',
    sourceConfidence: Math.max(candidate.sourceConfidence ?? 0, 0.85),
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
  leads = [],
  timeWindows,
  freshnessPolicy,
  discoveryIntents,
  originalQuery,
  sourceRegistry = mvpSourceRegistry,
  coarseLocality,
  entityResolver = entityResolution,
  now = new Date(),
}: VerifyWebEvidenceInput): WebEvidenceVerificationResult => {
  const discoveredPageCandidates = leads.map((lead) =>
    createDiscoveredPageCandidate(lead, sourceRegistry, coarseLocality));
  const extractedCandidates = inspections.flatMap((inspection) => {
    if (inspection.status !== 'INSPECTED') return [];
    const source = sourceDefinitionForWebEvidence(inspection.sourceDomain, sourceRegistry, coarseLocality);
    const classification = classifyWebSource(source);
    if (classification === 'DISCOVERY_ONLY' || classification === 'SIGNAL_ONLY') return [];
    return inspection.structuredEvents.flatMap((payload) => schemaOrgEventParser.parse(payload, {
      source,
      sourceUrl: inspection.sourceUrl,
      retrievedAt: inspection.retrievedAt,
    }));
  });
  const canonicalCandidates = entityResolver.resolve(extractedCandidates)
    .map((candidate) => promoteCorroboratedCandidate(candidate, sourceRegistry));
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
    const source = sourceDefinitionForWebEvidence(inspection.sourceDomain, sourceRegistry, coarseLocality);
    const matching = evidence.filter(({ candidate }) => candidate.provenance.some(({ url }) =>
      url === inspection.sourceUrl));
    const sourceVerificationStatus = inspection.status === 'NO_STRUCTURED_EVENT'
      ? 'INSUFFICIENT_EVIDENCE'
      : inspection.status !== 'INSPECTED'
        ? 'INSPECTION_FAILED'
        : classifyWebSource(source) === 'DISCOVERY_ONLY' || classifyWebSource(source) === 'SIGNAL_ONLY'
          ? 'INSUFFICIENT_EVIDENCE'
        : source.legalUsageStatus !== 'APPROVED'
          ? 'SOURCE_NOT_APPROVED'
          : matching[0]?.verificationStatus ?? 'INSUFFICIENT_EVIDENCE';
    return {
      sourceDomain: inspection.sourceDomain,
      sourceUrl: inspection.sourceUrl,
      sourceAuthority: source.authority,
      sourceClassification: classifyWebSource(source),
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
    discoveredPageCandidates,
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
      pageClassificationCounts: discoveredPageCandidates.reduce<Record<WebSourceClassification, number>>(
        (counts, candidate) => {
          const classification = candidate.webClassification ?? 'DISCOVERY_ONLY';
          counts[classification] += 1;
          return counts;
        },
        { AUTHORITATIVE: 0, CORROBORATED: 0, DISCOVERY_ONLY: 0, SIGNAL_ONLY: 0 },
      ),
    },
  };
};

/** Test/helper registry factory that keeps source policy explicit and local. */
export const createWebEvidenceSourceRegistry = (
  sources: readonly SourceDefinition[],
): SourceRegistry => createSourceRegistry(sources);

// Re-exporting the authority seam makes its reuse explicit without creating a second verifier.
export const webEvidenceFieldAuthorityVerificationEngine = fieldAuthorityVerificationEngine;
