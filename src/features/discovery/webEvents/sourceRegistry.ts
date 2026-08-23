import type { IngestionAdapter } from './providers';
import type {
  DiscoverySource,
  GeographicScope,
  IngestionMethod,
  SourcePack,
} from './types';

export interface SourceRegistryQuery {
  destination: GeographicScope;
  categories?: readonly string[];
  ingestionMethods?: readonly IngestionMethod[];
}

export interface SourcePackQuery {
  categories?: readonly string[];
  ingestionMethods?: readonly IngestionMethod[];
}

export interface SourceRegistry {
  getById(sourceId: string): DiscoverySource | undefined;
  getEnabled(query: SourceRegistryQuery): readonly DiscoverySource[];
  getPack(packId: string): SourcePack | undefined;
  getEnabledForPack(packId: string, query?: SourcePackQuery): readonly DiscoverySource[];
  getApprovedDomains(query: SourceRegistryQuery): readonly string[];
}

const normalized = (value: string | undefined) => value?.trim().toLocaleLowerCase();

const matchesScope = (source: DiscoverySource, destination: GeographicScope) =>
  normalized(source.country) === normalized(destination.country) &&
  (!source.region || normalized(source.region) === normalized(destination.region)) &&
  (!source.city || normalized(source.city) === normalized(destination.city));

const matchesCategories = (source: DiscoverySource, categories: readonly string[] | undefined) => {
  if (!categories?.length || !source.categories.length) {
    return true;
  }

  const requested = new Set(categories.map((category) => normalized(category)));
  return source.categories.some((category) => requested.has(normalized(category)));
};

const matchesMethods = (
  source: DiscoverySource,
  methods: readonly IngestionMethod[] | undefined,
) => !methods?.length || methods.includes(source.ingestionMethod);

const normalizeDomain = (domain: string) => domain.trim().toLocaleLowerCase().replace(/^www\./, '');

export const createSourceRegistry = (
  sources: readonly DiscoverySource[],
  packs: readonly SourcePack[] = [],
): SourceRegistry => {
  const byId = new Map(sources.map((source) => [source.id, source]));
  const packsById = new Map(packs.map((pack) => [pack.id, pack]));

  const getEnabled = (query: SourceRegistryQuery) =>
    sources
      .filter(
        (source) =>
          source.enabled &&
          source.reviewStatus === 'APPROVED' &&
          matchesScope(source, query.destination) &&
          matchesCategories(source, query.categories) &&
          matchesMethods(source, query.ingestionMethods),
      )
      .sort((left, right) => right.priority - left.priority || left.id.localeCompare(right.id));

  return {
    getById: (sourceId) => byId.get(sourceId),
    getEnabled,
    getPack: (packId) => packsById.get(packId),
    getEnabledForPack: (packId, query = {}) => {
      const pack = packsById.get(packId);
      if (!pack) {
        return [];
      }

      const packSourceIds = new Set(pack.sourceIds);
      return getEnabled({ destination: pack, ...query }).filter((source) =>
        packSourceIds.has(source.id),
      );
    },
    getApprovedDomains: (query) => [
      ...new Set(getEnabled(query).map((source) => normalizeDomain(source.domain))),
    ],
  };
};

export const selectIngestionAdapter = (
  source: DiscoverySource,
  adapters: readonly IngestionAdapter[],
) => adapters.find((adapter) => adapter.methods.includes(source.ingestionMethod));
