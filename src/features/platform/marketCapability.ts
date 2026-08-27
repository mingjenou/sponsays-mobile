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

const sameOptional = (configured?: string, requested?: string): boolean =>
  !configured || Boolean(requested && configured.toLocaleLowerCase() === requested.toLocaleLowerCase());

export const createMarketCapabilityRegistry = (
  entries: readonly MarketCapability[] = [],
): MarketCapabilityRegistry => ({
  entries,
  get: (input) => entries.find((entry) => entry.provider === input.provider &&
    sameOptional(entry.countryCode, input.countryCode) &&
    sameOptional(entry.regionLabel, input.regionLabel) &&
    sameOptional(entry.localityLabel, input.localityLabel)) ?? {
      provider: input.provider,
      status: 'UNKNOWN',
      evidenceSource: 'FUTURE_CONFIG',
      ...(input.countryCode ? { countryCode: input.countryCode } : {}),
      ...(input.regionLabel ? { regionLabel: input.regionLabel } : {}),
      ...(input.localityLabel ? { localityLabel: input.localityLabel } : {}),
    },
});

export const emptyMarketCapabilityRegistry = createMarketCapabilityRegistry();
