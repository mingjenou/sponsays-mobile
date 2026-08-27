import type { PlannedSearchQuery } from './types';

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
}

export interface WebSearchGateway {
  readonly id: string;
  search(query: PlannedSearchQuery): Promise<WebSearchGatewayResult>;
}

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
