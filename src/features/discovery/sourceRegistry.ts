export type SourceAccessMethod =
  | 'OFFICIAL_API'
  | 'PARTNER_API'
  | 'STRUCTURED_WEB'
  | 'OFFICIAL_WEBSITE'
  | 'TOURISM'
  | 'SOCIAL_SIGNAL'
  | 'USER_SUBMITTED'
  | 'MERCHANT_SUBMITTED';

export type SourceAuthority =
  | 'OFFICIAL_ORGANIZER'
  | 'OFFICIAL_VENUE'
  | 'TICKETING'
  | 'TOURISM'
  | 'GOOGLE'
  | 'TRUSTED_WEB'
  | 'BLOG'
  | 'SOCIAL'
  | 'USER_GENERATED'
  | 'UNKNOWN';

export type LegalUsageStatus = 'APPROVED' | 'REVIEW_REQUIRED' | 'PROHIBITED' | 'UNKNOWN';

/**
 * Governs what a discovered web page may contribute. Classification is about
 * evidence authority, not popularity or search rank.
 */
export type WebSourceClassification =
  | 'AUTHORITATIVE'
  | 'CORROBORATED'
  | 'DISCOVERY_ONLY'
  | 'SIGNAL_ONLY';

export type DiscoverySourceClass =
  | 'PLACES'
  | 'EVENTS'
  | 'STRUCTURED_EVENTS'
  | 'TOURISM'
  | 'WEB_DISCOVERY'
  | 'SOCIAL_SIGNAL'
  | 'USER_SUBMISSION'
  | 'MERCHANT_SUBMISSION';

export interface SourceDefinition {
  readonly id: string;
  readonly name: string;
  readonly domain?: string;
  readonly sourceType: DiscoverySourceClass;
  readonly region?: string;
  readonly country?: string;
  readonly city?: string;
  readonly categories: readonly string[];
  readonly accessMethod: SourceAccessMethod;
  readonly authority: SourceAuthority;
  readonly enabled: boolean;
  /** Relative ordering only. Result Controls may replace this policy later. */
  readonly priority: number;
  readonly refreshIntervalMinutes?: number;
  readonly parser?: string;
  readonly reliability?: number;
  readonly legalUsageStatus: LegalUsageStatus;
  readonly webClassification?: WebSourceClassification;
  /** Human-review evidence for why this source may participate in bounded discovery. */
  readonly policyUrl?: string;
  readonly policyReviewedAt?: string;
  readonly allowedUses?: readonly ('SEARCH_DISCOVERY' | 'STRUCTURED_EVENT_FACTS' | 'ATTRIBUTION_LINK')[];
  readonly lastSuccessfulFetch?: string;
  readonly lastFailure?: string;
}

export const classifyWebSource = (
  source: Pick<SourceDefinition, 'authority' | 'sourceType' | 'webClassification'>,
): WebSourceClassification => {
  if (source.webClassification) return source.webClassification;
  if (source.sourceType === 'SOCIAL_SIGNAL' || source.authority === 'SOCIAL') return 'SIGNAL_ONLY';
  if (['OFFICIAL_ORGANIZER', 'OFFICIAL_VENUE', 'TOURISM', 'TICKETING'].includes(source.authority)) {
    return 'AUTHORITATIVE';
  }
  if (source.authority === 'TRUSTED_WEB' || source.authority === 'GOOGLE') return 'CORROBORATED';
  return 'DISCOVERY_ONLY';
};

export interface SourceRegistry {
  readonly sources: readonly SourceDefinition[];
  get(sourceId: string): SourceDefinition | undefined;
  enabledFor(input: {
    country?: string;
    city?: string;
    category?: string;
  }): readonly SourceDefinition[];
}

const matchesOptionalRegion = (sourceValue: string | undefined, requestedValue: string | undefined): boolean =>
  !sourceValue || !requestedValue || sourceValue.toLocaleLowerCase() === requestedValue.toLocaleLowerCase();

const approvedForStructuredWeb = (source: SourceDefinition): boolean =>
  source.enabled &&
  source.legalUsageStatus === 'APPROVED' &&
  Boolean(source.domain) &&
  (source.accessMethod === 'STRUCTURED_WEB' || source.accessMethod === 'OFFICIAL_WEBSITE') &&
  Boolean(source.allowedUses?.includes('STRUCTURED_EVENT_FACTS'));

export const createSourceRegistry = (sources: readonly SourceDefinition[]): SourceRegistry => ({
  sources,
  get: (sourceId) => sources.find((source) => source.id === sourceId),
  enabledFor: ({ country, city, category }) => sources
    .filter((source) => source.enabled)
    .filter((source) => matchesOptionalRegion(source.country, country))
    .filter((source) => matchesOptionalRegion(source.city, city))
    .filter((source) => !category || source.categories.length === 0 || source.categories.includes(category))
    .sort((left, right) => right.priority - left.priority),
});

/**
 * Selects only explicitly reviewed sources for the resolved coarse locality.
 * A constrained source never becomes global when locality evidence is absent.
 */
export const approvedStructuredWebSourcesFor = (
  registry: SourceRegistry,
  input: { readonly countryCode?: string; readonly region?: string; readonly city?: string },
): readonly SourceDefinition[] => registry.sources
  .filter(approvedForStructuredWeb)
  .filter((source) => !source.country || (
    Boolean(input.countryCode) && source.country.toLocaleUpperCase() === input.countryCode!.toLocaleUpperCase()
  ))
  .filter((source) => !source.region || (
    Boolean(input.region) && source.region.toLocaleLowerCase() === input.region!.toLocaleLowerCase()
  ))
  .filter((source) => !source.city || (
    Boolean(input.city) && source.city.toLocaleLowerCase() === input.city!.toLocaleLowerCase()
  ))
  .sort((left, right) => right.priority - left.priority);

export const MVP_SOURCE_DEFINITIONS = [
  {
    id: 'google-places',
    name: 'Google Maps',
    domain: 'google.com',
    sourceType: 'PLACES',
    categories: [],
    accessMethod: 'OFFICIAL_API',
    authority: 'GOOGLE',
    enabled: true,
    priority: 100,
    legalUsageStatus: 'APPROVED',
    webClassification: 'CORROBORATED',
  },
  {
    id: 'ticketmaster',
    name: 'Ticketmaster',
    domain: 'ticketmaster.com',
    sourceType: 'EVENTS',
    categories: ['events'],
    accessMethod: 'OFFICIAL_API',
    authority: 'TICKETING',
    enabled: true,
    priority: 100,
    legalUsageStatus: 'APPROVED',
    webClassification: 'AUTHORITATIVE',
  },
  {
    id: 'city-of-adelaide-events',
    name: 'City of Adelaide',
    domain: 'cityofadelaide.com.au',
    sourceType: 'STRUCTURED_EVENTS',
    country: 'AU',
    city: 'Adelaide',
    categories: ['events'],
    accessMethod: 'STRUCTURED_WEB',
    authority: 'OFFICIAL_ORGANIZER',
    enabled: true,
    priority: 96,
    parser: 'schema.org/Event',
    reliability: 0.95,
    legalUsageStatus: 'APPROVED',
    webClassification: 'AUTHORITATIVE',
    policyReviewedAt: '2026-09-20',
    allowedUses: ['SEARCH_DISCOVERY', 'STRUCTURED_EVENT_FACTS', 'ATTRIBUTION_LINK'],
  },
  {
    id: 'south-australia-tourism',
    name: 'South Australia Tourism',
    domain: 'southaustralia.com',
    sourceType: 'TOURISM',
    country: 'AU',
    region: 'South Australia',
    categories: [],
    accessMethod: 'OFFICIAL_WEBSITE',
    authority: 'TOURISM',
    enabled: true,
    priority: 92,
    parser: 'schema.org/Event',
    reliability: 0.92,
    legalUsageStatus: 'APPROVED',
    webClassification: 'AUTHORITATIVE',
    policyReviewedAt: '2026-09-20',
    allowedUses: ['SEARCH_DISCOVERY', 'STRUCTURED_EVENT_FACTS', 'ATTRIBUTION_LINK'],
  },
  {
    id: 'adelaide-festival-centre-events',
    name: 'Adelaide Festival Centre',
    domain: 'adelaidefestivalcentre.com.au',
    sourceType: 'STRUCTURED_EVENTS',
    country: 'AU',
    city: 'Adelaide',
    categories: ['events'],
    accessMethod: 'OFFICIAL_WEBSITE',
    authority: 'OFFICIAL_VENUE',
    enabled: true,
    priority: 94,
    parser: 'schema.org/Event',
    reliability: 0.95,
    legalUsageStatus: 'APPROVED',
    webClassification: 'AUTHORITATIVE',
    policyReviewedAt: '2026-09-20',
    allowedUses: ['SEARCH_DISCOVERY', 'STRUCTURED_EVENT_FACTS', 'ATTRIBUTION_LINK'],
  },
  {
    id: 'unreviewed-official-web',
    name: 'Other official event and tourism pages',
    sourceType: 'WEB_DISCOVERY',
    categories: ['events'],
    accessMethod: 'STRUCTURED_WEB',
    authority: 'UNKNOWN',
    enabled: false,
    priority: 0,
    parser: 'schema.org/Event',
    legalUsageStatus: 'REVIEW_REQUIRED',
    webClassification: 'DISCOVERY_ONLY',
  },
] as const satisfies readonly SourceDefinition[];

export const mvpSourceRegistry = createSourceRegistry(MVP_SOURCE_DEFINITIONS);
