import type { DiscoveryContext } from '../context';
import { createDoDiscoveryContext } from '../context';
import { resolveDiscoverySearchContext } from '../destination';
import type {
  DestinationErrorCode,
  DestinationServiceResult,
  ResolvedDestination,
} from '../destinationContract';
import type {
  DestinationSuggestion,
  DiscoveryFilters,
} from '../types';
import {
  getZonedDateKey,
  getZonedTimeKey,
} from '../zonedWhen';
import type { ProviderHealth } from '../providerTypes';
import { createResolvedSearchRequest } from './searchOrchestrator';
import { createSearchPlan } from './searchPlanner';
import { SupabaseWebSearchGateway } from './supabaseWebSearchGateway';
import type { PlannedSearchQuery } from './types';
import type {
  WebSearchErrorCode,
  WebSearchGateway,
  WebSearchLead,
} from './webSearchGateway';
import { supportsWebEvidenceInspection } from './webSearchGateway';
import { verifyExtractedWebEvidence } from './webEvidenceVerification';

export const LIVE_WEB_SEARCH_SMOKE_CITIES = [
  { city: 'Adelaide', expectedCountryCode: 'AU' },
  { city: 'Melbourne', expectedCountryCode: 'AU' },
  { city: 'London', expectedCountryCode: 'GB' },
] as const;

export const MAX_LIVE_WEB_SMOKE_CALLS = LIVE_WEB_SEARCH_SMOKE_CITIES.length * 2;

export type LiveWebSearchSmokeErrorCode =
  | 'DESTINATION_LOOKUP_FAILED'
  | 'LOCALITY_UNAVAILABLE'
  | 'UNAUTHENTICATED'
  | 'PROVIDER_NOT_CONFIGURED'
  | 'PROVIDER_RATE_LIMITED'
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_ERROR';

export interface LiveWebSearchSmokeLead {
  readonly title: string;
  readonly sourceDomain: string;
  readonly publishedAt?: string;
}

export interface LiveWebEvidenceSmokeItem {
  readonly sourceDomain: string;
  readonly sourceAuthority: string;
  readonly legalUsageStatus: string;
  readonly inspectionStatus: string;
  readonly structuredEventCount: number;
  readonly eventTitle?: string;
  readonly startsAt?: string;
  readonly endsAt?: string;
  readonly venueName?: string;
  readonly temporalConsistencyStatus?: string;
  readonly sourceVerificationStatus: string;
  readonly canonicalVerificationStatus?: string;
}

export interface LiveWebSearchSmokeResult {
  readonly city: string;
  readonly localityLabel?: string;
  readonly regionLabel?: string;
  readonly countryLabel?: string;
  readonly countryCode?: string;
  readonly expectedCountryCode: string;
  readonly timeZone?: string;
  readonly freshnessRequirement: 'LIVE' | 'RECENT';
  readonly braveFreshnessFilter: 'pd' | 'pw';
  readonly providerStatus: ProviderHealth;
  readonly resultCount: number;
  readonly latencyMs: number;
  readonly marketCountryUnavailable: boolean;
  readonly leads: readonly LiveWebSearchSmokeLead[];
  readonly webEvidence: readonly LiveWebEvidenceSmokeItem[];
  readonly inspectionAttemptedCount?: number;
  readonly inspectionSuccessCount?: number;
  readonly structuredEventCount?: number;
  readonly inspectionParseFailureCount?: number;
  readonly inspectionLatencyMs?: number;
  readonly errorCode?: LiveWebSearchSmokeErrorCode;
}

export interface LiveWebSearchSmokeDependencies {
  readonly searchDestinations: (
    query: string,
  ) => Promise<DestinationServiceResult<DestinationSuggestion[]>>;
  readonly resolveDestination: (
    placeId: string,
  ) => Promise<DestinationServiceResult<ResolvedDestination>>;
  readonly createGateway: (context: DiscoveryContext) => WebSearchGateway;
  readonly now: () => Date;
}

const defaultDependencies: LiveWebSearchSmokeDependencies = {
  searchDestinations: async (query) => {
    const service = await import('../destinationService');
    return service.searchDestinations(query);
  },
  resolveDestination: async (placeId) => {
    const service = await import('../destinationService');
    return service.resolveDestination(placeId);
  },
  createGateway: (context) => new SupabaseWebSearchGateway({ context }),
  now: () => new Date(),
};

const normalizedCity = (value: string): string =>
  value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const suggestionScore = (suggestion: DestinationSuggestion, city: string): number => {
  const wanted = normalizedCity(city);
  const main = normalizedCity(suggestion.mainText);
  const label = normalizedCity(suggestion.label);
  if (main === wanted) return 100;
  if (main.startsWith(wanted)) return 80;
  if (main.includes(wanted)) return 60;
  if (label.startsWith(wanted)) return 40;
  if (label.includes(wanted)) return 20;
  return 0;
};

export const selectSmokeDestinationSuggestion = (
  suggestions: readonly DestinationSuggestion[],
  city: string,
): DestinationSuggestion | undefined => suggestions
  .map((suggestion) => ({ suggestion, score: suggestionScore(suggestion, city) }))
  .filter(({ score }) => score > 0)
  .sort((left, right) => right.score - left.score)[0]?.suggestion;

const filtersFor = (destination: ResolvedDestination, now: Date): DiscoveryFilters => ({
  location: destination,
  timeMode: 'NOW',
  requestedLocalDate: getZonedDateKey(now, destination.timeZone),
  requestedLocalTime: getZonedTimeKey(now, destination.timeZone),
  requestedDateTime: now.toISOString(),
  availability: 'flexible',
  budget: 'flexible',
  partySize: 'two',
  age: 'any',
});

const contextFor = async (
  destination: ResolvedDestination,
  now: Date,
): Promise<DiscoveryContext | undefined> => {
  const searchContext = await resolveDiscoverySearchContext(destination, {
    getCurrentLocation: async () => undefined,
    resolveCurrentTimeZone: async () => undefined,
  });
  return searchContext
    ? createDoDiscoveryContext(searchContext, 'live music tonight', filtersFor(destination, now))
    : undefined;
};

const safeGatewayError = (code: WebSearchErrorCode | undefined): LiveWebSearchSmokeErrorCode => {
  if (code === 'LOCALITY_UNAVAILABLE' || code === 'UNAUTHENTICATED' ||
    code === 'PROVIDER_NOT_CONFIGURED' || code === 'PROVIDER_RATE_LIMITED' ||
    code === 'PROVIDER_TIMEOUT' || code === 'PROVIDER_ERROR') return code;
  return 'PROVIDER_ERROR';
};

const safeDestinationError = (
  code: DestinationErrorCode | undefined,
): LiveWebSearchSmokeErrorCode => {
  if (code === 'UNAUTHENTICATED' || code === 'PROVIDER_NOT_CONFIGURED') return code;
  return 'DESTINATION_LOOKUP_FAILED';
};

const safeLeads = (leads: readonly WebSearchLead[]): LiveWebSearchSmokeLead[] => leads
  .slice(0, 5)
  .map((lead) => ({
    title: lead.title,
    sourceDomain: lead.sourceDomain,
    ...(lead.publishedAt ? { publishedAt: lead.publishedAt } : {}),
  }));

const failureForCity = (
  city: string,
  expectedCountryCode: string,
  errorCode: LiveWebSearchSmokeErrorCode = 'DESTINATION_LOOKUP_FAILED',
): LiveWebSearchSmokeResult => ({
  city,
  expectedCountryCode,
  freshnessRequirement: 'LIVE',
  braveFreshnessFilter: 'pd',
  providerStatus: 'UNAVAILABLE',
  resultCount: 0,
  latencyMs: 0,
  marketCountryUnavailable: true,
  leads: [],
  webEvidence: [],
  errorCode,
});

const runVariant = async ({
  city,
  expectedCountryCode,
  destination,
  context,
  query,
  freshnessRequirement,
  gateway,
  resolvedRequest,
}: {
  city: string;
  expectedCountryCode: string;
  destination: ResolvedDestination;
  context: DiscoveryContext;
  query: PlannedSearchQuery;
  freshnessRequirement: 'LIVE' | 'RECENT';
  gateway: WebSearchGateway;
  resolvedRequest: ReturnType<typeof createResolvedSearchRequest>;
}): Promise<LiveWebSearchSmokeResult> => {
  const plannedQuery = {
    ...query,
    id: `${query.id}-smoke-${freshnessRequirement.toLocaleLowerCase()}`,
    freshnessRequirement,
  };
  const inspectionGateway = freshnessRequirement === 'LIVE' && supportsWebEvidenceInspection(gateway)
    ? gateway
    : undefined;
  const inspectionResult = inspectionGateway
    ? await inspectionGateway.inspectStructuredEvents(plannedQuery)
    : undefined;
  const result = inspectionResult ?? await gateway.search(plannedQuery);
  const verified = inspectionResult
    ? verifyExtractedWebEvidence({
        inspections: inspectionResult.inspections,
        timeWindows: resolvedRequest.resolvedTimeWindows,
        freshnessPolicy: resolvedRequest.freshnessPolicy,
        discoveryIntents: resolvedRequest.discoveryIntents,
        originalQuery: resolvedRequest.originalQuery,
        coarseLocality: resolvedRequest.discoveryContext.coarseLocality,
      })
    : undefined;
  const webEvidence: LiveWebEvidenceSmokeItem[] = verified
    ? verified.pageOutcomes.flatMap((page) => {
        const events = verified.evidence.filter(({ candidate }) => candidate.provenance.some(({ url }) => {
          return url === page.sourceUrl;
        }));
        if (!events.length) return [{
          sourceDomain: page.sourceDomain,
          sourceAuthority: page.sourceAuthority,
          legalUsageStatus: page.legalUsageStatus,
          inspectionStatus: page.inspectionStatus,
          structuredEventCount: page.structuredEventCount,
          sourceVerificationStatus: page.sourceVerificationStatus,
        }];
        return events.slice(0, 5).map(({ candidate, temporalConsistency, verificationStatus }) => ({
          sourceDomain: page.sourceDomain,
          sourceAuthority: page.sourceAuthority,
          legalUsageStatus: page.legalUsageStatus,
          inspectionStatus: page.inspectionStatus,
          structuredEventCount: page.structuredEventCount,
          eventTitle: candidate.title,
          ...(candidate.startsAt ? { startsAt: candidate.startsAt } : {}),
          ...(candidate.endsAt ? { endsAt: candidate.endsAt } : {}),
          ...(candidate.venueName ? { venueName: candidate.venueName } : {}),
          temporalConsistencyStatus: temporalConsistency.status,
          sourceVerificationStatus: page.sourceVerificationStatus,
          canonicalVerificationStatus: verificationStatus,
        }));
      }).slice(0, 15)
    : [];
  return {
    city,
    localityLabel: context.coarseLocality?.localityLabel ?? destination.localityLabel,
    ...(context.coarseLocality?.regionLabel || destination.regionLabel
      ? { regionLabel: context.coarseLocality?.regionLabel ?? destination.regionLabel }
      : {}),
    ...(context.coarseLocality?.countryLabel || destination.countryLabel
      ? { countryLabel: context.coarseLocality?.countryLabel ?? destination.countryLabel }
      : {}),
    ...(context.coarseLocality?.countryCode || destination.countryCode
      ? { countryCode: context.coarseLocality?.countryCode ?? destination.countryCode }
      : {}),
    expectedCountryCode,
    timeZone: context.timeZone,
    freshnessRequirement,
    braveFreshnessFilter: freshnessRequirement === 'LIVE' ? 'pd' : 'pw',
    providerStatus: result.providerHealth ?? (result.status === 'SUCCESS' ? 'HEALTHY' : 'UNAVAILABLE'),
    resultCount: result.leads.length,
    latencyMs: result.latencyMs,
    marketCountryUnavailable: result.diagnostics?.marketCountryUnavailable ?? !context.coarseLocality?.countryCode,
    leads: safeLeads(result.leads),
    webEvidence,
    ...(inspectionResult ? {
      inspectionAttemptedCount: inspectionResult.inspectionDiagnostics.attemptedCount,
      inspectionSuccessCount: inspectionResult.inspectionDiagnostics.successCount,
      structuredEventCount: inspectionResult.inspectionDiagnostics.structuredEventCount,
      inspectionParseFailureCount: inspectionResult.inspectionDiagnostics.parseFailureCount,
      inspectionLatencyMs: inspectionResult.inspectionDiagnostics.latencyMs,
    } : {}),
    ...(result.status === 'SUCCESS' ? {} : { errorCode: safeGatewayError(result.errorCode) }),
  };
};

/** Six-call maximum, no recovery, no retry, no pagination, and no persistence. */
export const runLiveWebSearchSmoke = async (
  dependencies: LiveWebSearchSmokeDependencies = defaultDependencies,
): Promise<LiveWebSearchSmokeResult[]> => {
  const output: LiveWebSearchSmokeResult[] = [];
  for (const definition of LIVE_WEB_SEARCH_SMOKE_CITIES) {
    try {
      const suggestions = await dependencies.searchDestinations(definition.city);
      const suggestion = suggestions.ok
        ? selectSmokeDestinationSuggestion(suggestions.value, definition.city)
        : undefined;
      if (!suggestion) {
        output.push(failureForCity(
          definition.city,
          definition.expectedCountryCode,
          safeDestinationError(suggestions.ok ? undefined : suggestions.code),
        ));
        continue;
      }
      const resolved = await dependencies.resolveDestination(suggestion.placeId);
      if (!resolved.ok) {
        output.push(failureForCity(
          definition.city,
          definition.expectedCountryCode,
          safeDestinationError(resolved.code),
        ));
        continue;
      }
      const now = dependencies.now();
      const context = await contextFor(resolved.value, now);
      if (!context?.coarseLocality?.localityLabel) {
        output.push({
          ...failureForCity(definition.city, definition.expectedCountryCode),
          ...(resolved.value.timeZone ? { timeZone: resolved.value.timeZone } : {}),
          errorCode: 'LOCALITY_UNAVAILABLE',
        });
        continue;
      }
      const request = createResolvedSearchRequest('live music tonight', context, 'QUICK', now);
      const planned = createSearchPlan(request).plannedQueries[0];
      if (!planned || planned.freshnessRequirement !== 'LIVE') {
        output.push(failureForCity(
          definition.city,
          definition.expectedCountryCode,
          'PROVIDER_ERROR',
        ));
        continue;
      }
      const gateway = dependencies.createGateway(context);
      output.push(await runVariant({
        ...definition,
        destination: resolved.value,
        context,
        query: planned,
        freshnessRequirement: planned.freshnessRequirement,
        gateway,
        resolvedRequest: request,
      }));
      output.push(await runVariant({
        ...definition,
        destination: resolved.value,
        context,
        query: planned,
        freshnessRequirement: 'RECENT',
        gateway,
        resolvedRequest: request,
      }));
    } catch {
      output.push(failureForCity(
        definition.city,
        definition.expectedCountryCode,
        'PROVIDER_ERROR',
      ));
    }
  }
  return output.slice(0, MAX_LIVE_WEB_SMOKE_CALLS);
};
