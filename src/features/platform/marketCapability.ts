export type PlatformProviderClass =
  | 'GOOGLE_PLACES'
  | 'TICKETMASTER'
  | 'WEB_DISCOVERY'
  | 'ROUTES'
  | 'TOURISM';

export type MarketCapabilityStatus = 'AVAILABLE' | 'LIMITED' | 'UNKNOWN' | 'UNAVAILABLE';
export type MarketCapabilityEvidenceSource = 'STATIC_MVP' | 'OBSERVED' | 'FUTURE_CONFIG';

export interface MarketCapability {
  readonly provider: PlatformProviderClass;
  readonly status: MarketCapabilityStatus;
  readonly evidenceSource: MarketCapabilityEvidenceSource;
  readonly countryCode?: string;
  readonly regionLabel?: string;
  readonly localityLabel?: string;
  readonly observedAt?: string;
}

export interface MarketCapabilityRegistry {
  readonly entries: readonly MarketCapability[];
  get(input: Pick<MarketCapability, 'provider' | 'countryCode' | 'regionLabel' | 'localityLabel'>): MarketCapability;
}

const normalizeScopePart = (value?: string): string | undefined => {
  const normalized = value?.trim().toLowerCase();
  return normalized || undefined;
};

const matchesScopePart = (configured?: string, requested?: string): boolean => {
  const normalizedConfigured = normalizeScopePart(configured);
  return normalizedConfigured === undefined || normalizedConfigured === normalizeScopePart(requested);
};

const scopeKey = (entry: Pick<MarketCapability, 'provider' | 'countryCode' | 'regionLabel' | 'localityLabel'>): string =>
  [entry.provider, entry.countryCode, entry.regionLabel, entry.localityLabel]
    .map((value) => normalizeScopePart(value) ?? '*')
    .join('|');

// Binary weights produce a deterministic specificity order for every optional-dimension combination.
const specificity = (entry: MarketCapability): number =>
  (normalizeScopePart(entry.countryCode) ? 1 : 0) +
  (normalizeScopePart(entry.regionLabel) ? 2 : 0) +
  (normalizeScopePart(entry.localityLabel) ? 4 : 0);

export const createMarketCapabilityRegistry = (
  entries: readonly MarketCapability[] = [],
): MarketCapabilityRegistry => {
  const registeredScopes = new Set<string>();
  for (const entry of entries) {
    const key = scopeKey(entry);
    if (registeredScopes.has(key)) throw new Error(`Duplicate market capability scope: ${key}`);
    registeredScopes.add(key);
  }
  const immutableEntries = Object.freeze([...entries]);
  return {
    entries: immutableEntries,
    get: (input) => immutableEntries
      .filter((entry) => entry.provider === input.provider &&
        matchesScopePart(entry.countryCode, input.countryCode) &&
        matchesScopePart(entry.regionLabel, input.regionLabel) &&
        matchesScopePart(entry.localityLabel, input.localityLabel))
      .reduce<MarketCapability | undefined>((best, entry) =>
        !best || specificity(entry) > specificity(best) ? entry : best, undefined) ?? {
        provider: input.provider,
        status: 'UNKNOWN',
        evidenceSource: 'FUTURE_CONFIG',
        ...(input.countryCode ? { countryCode: input.countryCode } : {}),
        ...(input.regionLabel ? { regionLabel: input.regionLabel } : {}),
        ...(input.localityLabel ? { localityLabel: input.localityLabel } : {}),
      },
  };
};

export const emptyMarketCapabilityRegistry = createMarketCapabilityRegistry();
