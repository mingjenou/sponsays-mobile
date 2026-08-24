import type { DiscoveryCandidate } from '@/src/types/place';
import {
  normalizeDiscoveryCandidate,
  type ActivityCandidate,
} from './activityCandidate';
import type { DiscoveryContext } from './context';
import type {
  EventIntelligenceOptions,
  EventIntelligenceProvider,
} from './eventIntelligence';
import type {
  MapIntelligenceProvider,
} from './mapIntelligence';
import type { ProviderHealth, ProviderHealthSnapshot } from './providerTypes';
import {
  mvpSourceRegistry,
  type SourceDefinition,
} from './sourceRegistry';

export interface DiscoveryProviderSearchOptions extends EventIntelligenceOptions {
  readonly placeStrategy: 'broad_nearby' | 'text_search';
}

export interface DiscoveryProviderResult {
  readonly candidates: readonly ActivityCandidate[];
  readonly health: ProviderHealthSnapshot;
  readonly message?: string;
}

export interface DiscoveryProvider<TRaw = unknown> {
  readonly id: string;
  readonly source: SourceDefinition;
  search(context: DiscoveryContext, options: DiscoveryProviderSearchOptions): Promise<DiscoveryProviderResult>;
  fetch?(externalId: string): Promise<TRaw>;
  refresh?(candidate: ActivityCandidate): Promise<ActivityCandidate>;
  normalize(raw: TRaw, context: DiscoveryContext): readonly ActivityCandidate[];
  sourceConfidence(candidate: ActivityCandidate): number;
}

const sourceOrThrow = (id: string): SourceDefinition => {
  const source = mvpSourceRegistry.get(id);
  if (!source) throw new Error(`Missing source definition: ${id}`);
  return source;
};

const normalizedRecords = (raw: unknown): readonly DiscoveryCandidate[] =>
  Array.isArray(raw) ? raw.filter((candidate): candidate is DiscoveryCandidate =>
    Boolean(candidate && typeof candidate === 'object' && 'providerId' in candidate && 'name' in candidate)) : [];

const snapshot = (
  providerId: string,
  status: ProviderHealth,
  startedAt: number,
  completedAt: string,
): ProviderHealthSnapshot => ({
  providerId,
  status,
  latencyMs: Date.now() - startedAt,
  ...(status === 'HEALTHY' || status === 'DEGRADED'
    ? { lastSuccess: completedAt }
    : { lastFailure: completedAt, failureCount: 1 }),
});

export class GooglePlacesProvider implements DiscoveryProvider<unknown> {
  readonly id = 'google-places';
  readonly source = sourceOrThrow(this.id);

  constructor(private readonly delegate?: MapIntelligenceProvider) {}

  normalize(raw: unknown): readonly ActivityCandidate[] {
    return normalizedRecords(raw).map((candidate) => normalizeDiscoveryCandidate(candidate));
  }

  sourceConfidence(): number {
    return 0.9;
  }

  async search(context: DiscoveryContext, options: DiscoveryProviderSearchOptions): Promise<DiscoveryProviderResult> {
    const startedAt = Date.now();
    const delegate = this.delegate ?? (await import('./mapIntelligence')).googleMapsIntelligenceProvider;
    const result = await delegate.discoverStructured(context, {
      strategy: options.placeStrategy,
      radiusMeters: options.radiusMeters,
      maxCandidates: options.maxCandidates,
      availabilityMinutes: options.availabilityMinutes,
      nowWindowMinutes: options.nowWindowMinutes,
    });
    const completedAt = new Date().toISOString();
    return {
      candidates: this.normalize(result.candidates),
      health: snapshot(this.id, result.health, startedAt, completedAt),
      ...(result.message ? { message: result.message } : {}),
    };
  }
}

export class TicketmasterProvider implements DiscoveryProvider<unknown> {
  readonly id = 'ticketmaster';
  readonly source = sourceOrThrow(this.id);

  constructor(private readonly delegate?: EventIntelligenceProvider) {}

  normalize(raw: unknown): readonly ActivityCandidate[] {
    return normalizedRecords(raw).map((candidate) => normalizeDiscoveryCandidate(candidate));
  }

  sourceConfidence(): number {
    return 0.9;
  }

  async search(context: DiscoveryContext, options: DiscoveryProviderSearchOptions): Promise<DiscoveryProviderResult> {
    const startedAt = Date.now();
    const delegate = this.delegate ?? (await import('./eventIntelligence')).ticketmasterEventIntelligenceProvider;
    const result = await delegate.discover(context, options);
    const completedAt = new Date().toISOString();
    return {
      candidates: this.normalize(result.candidates),
      health: snapshot(this.id, result.health, startedAt, completedAt),
      ...(result.message ? { message: result.message } : {}),
    };
  }
}

export interface StructuredEventProvider extends DiscoveryProvider {
  readonly source: SourceDefinition & { readonly accessMethod: 'STRUCTURED_WEB' | 'OFFICIAL_WEBSITE' };
}

export interface TourismProvider extends DiscoveryProvider {
  readonly source: SourceDefinition & { readonly sourceType: 'TOURISM' };
}

export interface WebDiscoveryProvider extends DiscoveryProvider {
  readonly source: SourceDefinition & { readonly sourceType: 'WEB_DISCOVERY' };
}

export interface UserSubmissionProvider extends DiscoveryProvider {
  readonly source: SourceDefinition & { readonly sourceType: 'USER_SUBMISSION' };
}

export const googlePlacesProvider = new GooglePlacesProvider();
export const ticketmasterProvider = new TicketmasterProvider();

export const searchDiscoveryProviders = async (
  providers: readonly DiscoveryProvider[],
  context: DiscoveryContext,
  options: DiscoveryProviderSearchOptions,
): Promise<{ candidates: readonly ActivityCandidate[]; health: readonly ProviderHealthSnapshot[] }> => {
  const settled = await Promise.allSettled(providers.map((provider) => provider.search(context, options)));
  const candidates: ActivityCandidate[] = [];
  const health: ProviderHealthSnapshot[] = [];
  settled.forEach((result, index) => {
    const providerId = providers[index]?.id ?? 'unknown-provider';
    if (result.status === 'fulfilled') {
      candidates.push(...result.value.candidates);
      health.push(result.value.health);
    } else {
      health.push({ providerId, status: 'UNAVAILABLE', lastFailure: new Date().toISOString(), failureCount: 1 });
    }
  });
  return { candidates, health };
};
