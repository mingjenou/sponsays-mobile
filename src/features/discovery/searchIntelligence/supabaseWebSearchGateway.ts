import type { DiscoveryContext } from '../context';
import { resolveCurrentCoarseLocality } from '../coarseLocality';
import type { ProviderHealth } from '../providerTypes';
import type { DiscoveryCoarseLocality } from '../types';
import type { PlannedSearchQuery } from './types';
import type {
  WebEvidenceGatewayResult,
  WebEvidenceInspectionGateway,
  WebSearchErrorCode,
  WebSearchGatewayDiagnostics,
  WebSearchGatewayResult,
  WebSearchLead,
  WebSourceInspectionStatus,
  WebStructuredSourceInspection,
} from './webSearchGateway';

interface FunctionInvocationResult {
  readonly data: unknown;
  readonly error: unknown;
}

export interface SupabaseWebSearchGatewayDependencies {
  readonly context: DiscoveryContext;
  readonly invoke?: (
    name: 'discover-web',
    options: { body: Readonly<Record<string, unknown>> },
  ) => Promise<FunctionInvocationResult>;
  readonly resolveCurrentLocality?: (context: DiscoveryContext) => Promise<DiscoveryCoarseLocality | undefined>;
  readonly now?: () => number;
}

const safeProviderHealth = (value: unknown): ProviderHealth =>
  value === 'HEALTHY' || value === 'DEGRADED' || value === 'UNAVAILABLE' || value === 'MISCONFIGURED'
    ? value
    : 'UNAVAILABLE';

const safeErrorCode = (value: unknown): WebSearchErrorCode => {
  const codes: readonly WebSearchErrorCode[] = [
    'UNAUTHENTICATED',
    'INVALID_REQUEST',
    'LOCALITY_UNAVAILABLE',
    'PROVIDER_NOT_CONFIGURED',
    'PROVIDER_RATE_LIMITED',
    'PROVIDER_TIMEOUT',
    'PROVIDER_ERROR',
  ];
  return typeof value === 'string' && codes.includes(value as WebSearchErrorCode)
    ? value as WebSearchErrorCode
    : 'PROVIDER_ERROR';
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const boundedInteger = (value: unknown, maximum: number): number | undefined =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= maximum
    ? value
    : undefined;

const privateNetworkHostname = (hostname: string): boolean => {
  const normalized = hostname.toLocaleLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!normalized || normalized === 'localhost' || normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') || normalized.endsWith('.internal')) return true;
  const parts = normalized.split('.');
  if (parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255)) {
    const first = Number(parts[0]);
    const second = Number(parts[1]);
    return first === 0 || first === 10 || first === 127 ||
      (first === 100 && second >= 64 && second <= 127) ||
      (first === 169 && second === 254) || (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168) || first >= 224;
  }
  return normalized.includes(':')
    ? normalized === '::' || normalized === '::1' || normalized.startsWith('::ffff:') || /^(fc|fd|fe8|fe9|fea|feb)/.test(normalized)
    : !normalized.includes('.');
};

const parseSafeLead = (value: unknown): WebSearchLead | undefined => {
  if (!isRecord(value) || value.kind !== 'DISCOVERY_LEAD' || typeof value.title !== 'string' ||
    typeof value.url !== 'string' || typeof value.snippet !== 'string' ||
    typeof value.sourceDomain !== 'string' || typeof value.retrievedAt !== 'string') return undefined;
  let url: URL;
  try {
    url = new URL(value.url);
  } catch {
    return undefined;
  }
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password ||
    privateNetworkHostname(url.hostname) || !Number.isFinite(Date.parse(value.retrievedAt))) return undefined;
  const publishedAt = typeof value.publishedAt === 'string' && Number.isFinite(Date.parse(value.publishedAt))
    ? new Date(value.publishedAt).toISOString()
    : undefined;
  return {
    kind: 'DISCOVERY_LEAD',
    title: value.title.slice(0, 200),
    url: url.toString(),
    snippet: value.snippet.slice(0, 500),
    ...(publishedAt ? { publishedAt } : {}),
    sourceDomain: url.hostname.replace(/^www\./i, '').toLocaleLowerCase(),
    retrievedAt: new Date(value.retrievedAt).toISOString(),
  };
};

const defaultInvoke = async (
  name: 'discover-web',
  options: { body: Readonly<Record<string, unknown>> },
): Promise<FunctionInvocationResult> => {
  const { supabase } = await import('../../../services/supabase/client');
  if (!supabase) return { data: null, error: new Error('Supabase is not configured.') };
  return supabase.functions.invoke(name, options);
};

const destinationLocality = (context: DiscoveryContext): DiscoveryCoarseLocality | undefined => {
  if (context.coarseLocality) return context.coarseLocality;
  if (context.locationMode !== 'DESTINATION') return undefined;
  const localityLabel = context.locationLabel.split(',')[0]?.trim();
  return localityLabel && !/^current location$/i.test(localityLabel) ? { localityLabel } : undefined;
};

const replaceCurrentLocation = (query: string, locality: string): string =>
  query.replace(/\bcurrent location\b/gi, locality);

const groundDestinationQueryWithoutCountryCode = (
  query: string,
  context: DiscoveryContext,
  locality: DiscoveryCoarseLocality,
): string => {
  if (context.locationMode !== 'DESTINATION' || locality.countryCode || locality.countryLabel) return query;
  const fullLabel = context.locationLabel.trim();
  if (!fullLabel || /^current location$/i.test(fullLabel) ||
    query.toLocaleLowerCase().includes(fullLabel.toLocaleLowerCase())) return query;
  const escapedLocality = locality.localityLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(escapedLocality, 'i').test(query)
    ? query.replace(new RegExp(escapedLocality, 'i'), fullLabel)
    : `${fullLabel} ${query}`;
};

const webRequestBody = (
  query: PlannedSearchQuery,
  context: DiscoveryContext,
  locality: DiscoveryCoarseLocality,
  inspectionMode?: 'STRUCTURED_EVENT_EVIDENCE' | 'AI_WEB_PILOT',
): Readonly<Record<string, unknown>> => ({
  query: groundDestinationQueryWithoutCountryCode(
    replaceCurrentLocation(query.query, locality.localityLabel),
    context,
    locality,
  ),
  timeWindow: query.timeWindow,
  freshnessRequirement: query.freshnessRequirement,
  geographyStrategy: query.geographyStrategy,
  coarseLocality: locality,
  ...(locality.countryCode ? { countryCode: locality.countryCode } : {}),
  searchLanguage: 'en',
  maxResults: 8,
  ...(inspectionMode ? { inspectionMode } : {}),
});

const safeInspectionStatus = (value: unknown): WebSourceInspectionStatus | undefined => {
  const statuses: readonly WebSourceInspectionStatus[] = [
    'INSPECTED',
    'NO_STRUCTURED_EVENT',
    'INSPECTION_UNAVAILABLE',
    'UNSAFE_TARGET',
    'TOO_MANY_REDIRECTS',
    'TIMEOUT',
    'NON_HTML',
    'RESPONSE_TOO_LARGE',
  ];
  return typeof value === 'string' && statuses.includes(value as WebSourceInspectionStatus)
    ? value as WebSourceInspectionStatus
    : undefined;
};

const parseSafeInspection = (value: unknown): WebStructuredSourceInspection | undefined => {
  if (!isRecord(value) || typeof value.sourceDomain !== 'string' || typeof value.sourceUrl !== 'string' ||
    typeof value.retrievedAt !== 'string' || !Array.isArray(value.structuredEvents) ||
    !isRecord(value.diagnostics)) return undefined;
  let sourceUrl: URL;
  try {
    sourceUrl = new URL(value.sourceUrl);
  } catch {
    return undefined;
  }
  const status = safeInspectionStatus(value.status);
  const latencyMs = boundedInteger(value.latencyMs, 60_000);
  const jsonLdBlockCount = boundedInteger(value.diagnostics.jsonLdBlockCount, 12);
  const parseFailureCount = boundedInteger(value.diagnostics.parseFailureCount, 12);
  const redirectCount = boundedInteger(value.diagnostics.redirectCount, 3);
  const bytesRead = boundedInteger(value.diagnostics.bytesRead, 512 * 1024 + 65_536);
  if (!status || latencyMs === undefined || jsonLdBlockCount === undefined ||
    parseFailureCount === undefined || redirectCount === undefined || bytesRead === undefined ||
    sourceUrl.protocol !== 'https:' || sourceUrl.username || sourceUrl.password ||
    !Number.isFinite(Date.parse(value.retrievedAt))) return undefined;
  const sourceDomain = sourceUrl.hostname.replace(/^www\./i, '').toLocaleLowerCase();
  if (value.sourceDomain.toLocaleLowerCase() !== sourceDomain) return undefined;
  return {
    sourceDomain,
    sourceUrl: sourceUrl.toString(),
    status,
    retrievedAt: new Date(value.retrievedAt).toISOString(),
    latencyMs,
    structuredEvents: value.structuredEvents.filter(isRecord).slice(0, 12),
    diagnostics: { jsonLdBlockCount, parseFailureCount, redirectCount, bytesRead },
  };
};

const errorPayloadFrom = async (data: unknown, error: unknown): Promise<Record<string, unknown> | undefined> => {
  if (isRecord(data) && isRecord(data.error)) return data;
  if (isRecord(error) && error.context instanceof Response) {
    try {
      const payload: unknown = await error.context.clone().json();
      return isRecord(payload) ? payload : undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
};

/**
 * Live M1B gateway. It invokes only the authenticated Supabase function and returns transient leads.
 * It is deliberately not constructed by the current Do or Around Me paths.
 */
export class SupabaseWebSearchGateway implements WebEvidenceInspectionGateway {
  readonly id = 'supabase-web-search';

  private readonly invoke: NonNullable<SupabaseWebSearchGatewayDependencies['invoke']>;
  private readonly resolveCurrentLocality: NonNullable<SupabaseWebSearchGatewayDependencies['resolveCurrentLocality']>;
  private readonly now: () => number;

  constructor(private readonly dependencies: SupabaseWebSearchGatewayDependencies) {
    this.invoke = dependencies.invoke ?? defaultInvoke;
    this.resolveCurrentLocality = dependencies.resolveCurrentLocality ?? resolveCurrentCoarseLocality;
    this.now = dependencies.now ?? (() => Date.now());
  }

  async search(query: PlannedSearchQuery): Promise<WebSearchGatewayResult> {
    const startedAt = this.now();
    const context = this.dependencies.context;
    const locality = context.locationMode === 'CURRENT'
      ? context.coarseLocality ?? await this.resolveCurrentLocality(context)
      : destinationLocality(context);
    if (!locality || /^current location$/i.test(locality.localityLabel.trim())) {
      return {
        status: 'FAILED',
        leads: [],
        latencyMs: this.now() - startedAt,
        providerHealth: 'DEGRADED',
        errorCode: 'LOCALITY_UNAVAILABLE',
        message: 'A verified coarse locality is unavailable.',
      };
    }

    const body = webRequestBody(query, context, locality);
    try {
      const response = await this.invoke('discover-web', { body });
      const payload = isRecord(response.data) ? response.data : undefined;
      if (response.error || !payload || !Array.isArray(payload.leads)) {
        const errorPayload = await errorPayloadFrom(response.data, response.error);
        const safeError = errorPayload && isRecord(errorPayload.error) ? errorPayload.error : undefined;
        return {
          status: 'FAILED',
          leads: [],
          latencyMs: this.now() - startedAt,
          providerHealth: safeProviderHealth(errorPayload?.health),
          errorCode: safeErrorCode(safeError?.code),
          message: typeof safeError?.message === 'string' ? safeError.message : 'Web discovery is unavailable.',
        };
      }
      const leads = payload.leads.map(parseSafeLead).filter((lead): lead is WebSearchLead => Boolean(lead)).slice(0, 10);
      const latencyMs = this.now() - startedAt;
      const health = safeProviderHealth(payload.health);
      const serverDiagnostics = isRecord(payload.diagnostics) ? payload.diagnostics : {};
      const diagnostics: WebSearchGatewayDiagnostics = {
        provider: 'brave-search',
        queryId: query.id,
        resultCount: leads.length,
        status: health,
        latencyMs,
        ...(serverDiagnostics.freshnessFilter === 'pd' || serverDiagnostics.freshnessFilter === 'pw' ||
          serverDiagnostics.freshnessFilter === 'pm'
          ? { freshnessFilter: serverDiagnostics.freshnessFilter }
          : {}),
        countryCodePresent: Boolean(locality.countryCode),
        marketCountryUnavailable: !locality.countryCode,
        geographyStrategy: query.geographyStrategy,
        recoveryStage: query.recoveryStage,
      };
      return { status: 'SUCCESS', leads, latencyMs, providerHealth: health, diagnostics };
    } catch {
      return {
        status: 'FAILED',
        leads: [],
        latencyMs: this.now() - startedAt,
        providerHealth: 'UNAVAILABLE',
        errorCode: 'PROVIDER_ERROR',
        message: 'Web discovery is unavailable.',
      };
    }
  }

  async inspectStructuredEvents(
    query: PlannedSearchQuery,
    inspectionMode: 'STRUCTURED_EVENT_EVIDENCE' | 'AI_WEB_PILOT' = 'STRUCTURED_EVENT_EVIDENCE',
  ): Promise<WebEvidenceGatewayResult> {
    const startedAt = this.now();
    const context = this.dependencies.context;
    const locality = context.locationMode === 'CURRENT'
      ? context.coarseLocality ?? await this.resolveCurrentLocality(context)
      : destinationLocality(context);
    const failure = (
      errorCode: WebSearchErrorCode,
      message: string,
      providerHealth: ProviderHealth = 'UNAVAILABLE',
    ): WebEvidenceGatewayResult => ({
      status: 'FAILED',
      leads: [],
      inspections: [],
      latencyMs: this.now() - startedAt,
      providerHealth,
      errorCode,
      message,
      inspectionDiagnostics: {
        attemptedCount: 0,
        successCount: 0,
        structuredEventCount: 0,
        parseFailureCount: 0,
        latencyMs: 0,
      },
    });
    if (!locality || /^current location$/i.test(locality.localityLabel.trim())) {
      return failure('LOCALITY_UNAVAILABLE', 'A verified coarse locality is unavailable.', 'DEGRADED');
    }
    try {
      const response = await this.invoke('discover-web', {
        body: webRequestBody(query, context, locality, inspectionMode),
      });
      const payload = isRecord(response.data) ? response.data : undefined;
      if (response.error || !payload || !Array.isArray(payload.leads) || !Array.isArray(payload.inspections)) {
        const errorPayload = await errorPayloadFrom(response.data, response.error);
        const safeError = errorPayload && isRecord(errorPayload.error) ? errorPayload.error : undefined;
        return failure(
          safeErrorCode(safeError?.code),
          typeof safeError?.message === 'string' ? safeError.message : 'Web evidence inspection is unavailable.',
          safeProviderHealth(errorPayload?.health),
        );
      }
      const leads = payload.leads.map(parseSafeLead).filter((lead): lead is WebSearchLead => Boolean(lead)).slice(0, 10);
      const inspections = payload.inspections
        .map(parseSafeInspection)
        .filter((inspection): inspection is WebStructuredSourceInspection => Boolean(inspection))
        .slice(0, 3);
      const diagnostics = isRecord(payload.diagnostics) ? payload.diagnostics : {};
      const attemptedCount = boundedInteger(diagnostics.inspectionAttemptedCount, 3) ?? inspections.length;
      const successCount = boundedInteger(diagnostics.inspectionSuccessCount, 3) ??
        inspections.filter(({ status }) => status === 'INSPECTED' || status === 'NO_STRUCTURED_EVENT').length;
      const structuredEventCount = boundedInteger(diagnostics.structuredEventCount, 36) ??
        inspections.reduce((count, item) => count + item.structuredEvents.length, 0);
      const parseFailureCount = boundedInteger(diagnostics.inspectionParseFailureCount, 36) ??
        inspections.reduce((count, item) => count + item.diagnostics.parseFailureCount, 0);
      const inspectionLatencyMs = boundedInteger(diagnostics.inspectionLatencyMs, 60_000) ??
        inspections.reduce((sum, item) => sum + item.latencyMs, 0);
      const health = safeProviderHealth(payload.health);
      return {
        status: 'SUCCESS',
        leads,
        inspections,
        latencyMs: this.now() - startedAt,
        providerHealth: health,
        diagnostics: {
          provider: 'brave-search',
          queryId: query.id,
          resultCount: leads.length,
          status: health,
          latencyMs: this.now() - startedAt,
          ...(diagnostics.freshnessFilter === 'pd' || diagnostics.freshnessFilter === 'pw' ||
            diagnostics.freshnessFilter === 'pm'
            ? { freshnessFilter: diagnostics.freshnessFilter }
            : {}),
          countryCodePresent: Boolean(locality.countryCode),
          marketCountryUnavailable: !locality.countryCode,
          geographyStrategy: query.geographyStrategy,
          recoveryStage: query.recoveryStage,
        },
        inspectionDiagnostics: {
          attemptedCount,
          successCount,
          structuredEventCount,
          parseFailureCount,
          latencyMs: inspectionLatencyMs,
        },
      };
    } catch {
      return failure('PROVIDER_ERROR', 'Web evidence inspection is unavailable.');
    }
  }
}
