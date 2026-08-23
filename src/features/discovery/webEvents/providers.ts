import type {
  DiscoveryBudgetConfig,
  DiscoverySource,
  GeographicScope,
  IngestionMethod,
  PotentialEventRecord,
  ProviderHealth,
  StructuredFeedMethod,
} from './types';

export interface DiscoveryDateWindow {
  startsAt: string;
  endsAt: string;
  timeZone: string;
}

export interface ProviderDiscoveryRequest {
  requestId: string;
  destination: GeographicScope;
  locationLabel: string;
  dateWindow: DiscoveryDateWindow;
  normalizedIntent: string;
  categories: readonly string[];
  budget: DiscoveryBudgetConfig;
}

export interface ProviderDiscoveryResult {
  providerId: string;
  health: ProviderHealth;
  potentialEvents: readonly PotentialEventRecord[];
  latencyMs: number;
  costUnits: number;
  failureCode?: string;
}

export interface EventDiscoveryProvider {
  readonly id: string;
  readonly ingestionMethods: readonly IngestionMethod[];
  discover(
    request: ProviderDiscoveryRequest,
    sources: readonly DiscoverySource[],
  ): Promise<ProviderDiscoveryResult>;
}

export interface IngestionRequest {
  requestId: string;
  source: DiscoverySource;
  dateWindow: DiscoveryDateWindow;
  normalizedIntent: string;
  categories: readonly string[];
}

export interface IngestionResult {
  adapterId: string;
  sourceId: string;
  potentialEvents: readonly PotentialEventRecord[];
  retrievedAt: string;
  warnings: readonly string[];
}

export interface IngestionAdapter {
  readonly id: string;
  readonly methods: readonly IngestionMethod[];
  ingest(request: IngestionRequest): Promise<IngestionResult>;
}

export interface StructuredFeedInput {
  requestId: string;
  source: DiscoverySource;
  method: StructuredFeedMethod;
  content: string;
  contentType: string;
  retrievedAt: string;
  dateWindow: DiscoveryDateWindow;
  maximumRecurrenceInstances: number;
}

/** Parsing contract only. Retrieval and concrete parsers begin in later phases. */
export interface StructuredFeedAdapter extends IngestionAdapter {
  readonly methods: readonly StructuredFeedMethod[];
  parse(input: StructuredFeedInput): Promise<IngestionResult>;
}

export interface WebSearchRequest {
  requestId: string;
  query: string;
  location: GeographicScope & { label: string };
  dateWindow: DiscoveryDateWindow;
  categories: readonly string[];
  allowedDomains?: readonly string[];
  maxResults: number;
}

/** A search hit is discovery evidence, never a recommendation candidate. */
export interface PotentialWebResult {
  kind: 'POTENTIAL_WEB_RESULT';
  title: string;
  url: string;
  snippet: string;
  domain: string;
  publishedAt?: string;
  retrievedAt: string;
}

export interface WebSearchResponse {
  providerId: string;
  results: readonly PotentialWebResult[];
  latencyMs: number;
  costUnits: number;
}

/** Implementations belong on a trusted server; mobile clients receive no keys. */
export interface WebSearchProvider {
  readonly id: string;
  readonly executionEnvironment: 'SERVER_ONLY';
  search(request: WebSearchRequest): Promise<WebSearchResponse>;
}
