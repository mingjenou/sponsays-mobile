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
  readonly lastSuccessfulFetch?: string;
  readonly lastFailure?: string;
}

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
  },
  {
    id: 'official-structured-events',
    name: 'Approved official event pages',
    sourceType: 'STRUCTURED_EVENTS',
    categories: ['events'],
    accessMethod: 'STRUCTURED_WEB',
    authority: 'OFFICIAL_ORGANIZER',
    enabled: false,
    priority: 90,
    parser: 'schema.org/Event',
    legalUsageStatus: 'REVIEW_REQUIRED',
  },
  {
    id: 'official-tourism',
    name: 'Approved tourism and destination sources',
    sourceType: 'TOURISM',
    categories: [],
    accessMethod: 'TOURISM',
    authority: 'TOURISM',
    enabled: false,
    priority: 70,
    legalUsageStatus: 'REVIEW_REQUIRED',
  },
] as const satisfies readonly SourceDefinition[];

export const mvpSourceRegistry = createSourceRegistry(MVP_SOURCE_DEFINITIONS);
