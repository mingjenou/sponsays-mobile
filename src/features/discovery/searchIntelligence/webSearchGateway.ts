import type { PlannedSearchQuery } from './types';
import type { ProviderHealth } from '../providerTypes';

/** Discovery evidence only. This shape is intentionally not an ActivityCandidate or recommendation. */
export interface WebSearchLead {
  readonly kind: 'DISCOVERY_LEAD';
  readonly title: string;
  readonly url: string;
  readonly snippet: string;
  readonly publishedAt?: string;
  readonly sourceDomain: string;
  readonly retrievedAt: string;
}

export type WebSearchResult = WebSearchLead;

export interface WebSearchGatewayResult {
  readonly status: 'SUCCESS' | 'DISABLED' | 'FAILED';
  readonly leads: readonly WebSearchLead[];
  readonly latencyMs: number;
  readonly message?: string;
  readonly providerHealth?: ProviderHealth;
  readonly errorCode?: WebSearchErrorCode;
  readonly diagnostics?: WebSearchGatewayDiagnostics;
}

export type WebSearchErrorCode =
  | 'UNAUTHENTICATED'
  | 'INVALID_REQUEST'
  | 'LOCALITY_UNAVAILABLE'
  | 'PROVIDER_NOT_CONFIGURED'
  | 'PROVIDER_RATE_LIMITED'
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_ERROR';

export interface WebSearchGatewayDiagnostics {
  readonly provider: 'brave-search';
  readonly queryId: string;
  readonly resultCount: number;
  readonly status: ProviderHealth;
  readonly latencyMs: number;
  readonly freshnessFilter?: 'pd' | 'pw' | 'pm';
  readonly countryCodePresent: boolean;
  readonly marketCountryUnavailable: boolean;
  readonly geographyStrategy: PlannedSearchQuery['geographyStrategy'];
  readonly recoveryStage: PlannedSearchQuery['recoveryStage'];
}

export interface WebSearchGateway {
  readonly id: string;
  search(query: PlannedSearchQuery): Promise<WebSearchGatewayResult>;
}

export type WebSourceInspectionStatus =
  | 'INSPECTED'
  | 'NO_STRUCTURED_EVENT'
  | 'INSPECTION_UNAVAILABLE'
  | 'UNSAFE_TARGET'
  | 'TOO_MANY_REDIRECTS'
  | 'TIMEOUT'
  | 'NON_HTML'
  | 'RESPONSE_TOO_LARGE';

export interface WebStructuredSourceInspection {
  readonly sourceDomain: string;
  readonly sourceUrl: string;
  readonly status: WebSourceInspectionStatus;
  readonly retrievedAt: string;
  readonly latencyMs: number;
  readonly structuredEvents: readonly unknown[];
  readonly diagnostics: {
    readonly jsonLdBlockCount: number;
    readonly parseFailureCount: number;
    readonly redirectCount: number;
    readonly bytesRead: number;
  };
}

export interface WebEvidenceGatewayResult extends WebSearchGatewayResult {
  readonly inspections: readonly WebStructuredSourceInspection[];
  readonly inspectionDiagnostics: {
    readonly attemptedCount: number;
    readonly successCount: number;
    readonly structuredEventCount: number;
    readonly parseFailureCount: number;
    readonly latencyMs: number;
  };
}

export interface WebEvidenceInspectionGateway extends WebSearchGateway {
  inspectStructuredEvents(
    query: PlannedSearchQuery,
    inspectionMode?: 'STRUCTURED_EVENT_EVIDENCE' | 'AI_WEB_PILOT',
  ): Promise<WebEvidenceGatewayResult>;
}

export const supportsWebEvidenceInspection = (
  gateway: WebSearchGateway,
): gateway is WebEvidenceInspectionGateway =>
  'inspectStructuredEvents' in gateway && typeof gateway.inspectStructuredEvents === 'function';

export class DisabledWebSearchGateway implements WebSearchGateway {
  readonly id = 'disabled-web-search';

  async search(_query: PlannedSearchQuery): Promise<WebSearchGatewayResult> {
    return { status: 'DISABLED', leads: [], latencyMs: 0, message: 'Live web search is not configured.' };
  }
}

export type MockWebSearchResolver = (
  query: PlannedSearchQuery,
) => readonly Omit<WebSearchLead, 'kind' | 'retrievedAt'>[] | Error;

export class MockWebSearchGateway implements WebSearchGateway {
  readonly id = 'mock-web-search';

  constructor(
    private readonly resolve: MockWebSearchResolver,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async search(query: PlannedSearchQuery): Promise<WebSearchGatewayResult> {
    const startedAt = this.now().getTime();
    const result = this.resolve(query);
    if (result instanceof Error) {
      return { status: 'FAILED', leads: [], latencyMs: this.now().getTime() - startedAt, message: result.message };
    }
    const retrievedAt = this.now().toISOString();
    return {
      status: 'SUCCESS',
      leads: result.map((lead) => ({ kind: 'DISCOVERY_LEAD', ...lead, retrievedAt })),
      latencyMs: this.now().getTime() - startedAt,
    };
  }
}
