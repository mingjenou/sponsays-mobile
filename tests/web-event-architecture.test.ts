import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_DISCOVERY_BUDGET,
  createSourceRegistry,
  selectIngestionAdapter,
  type CanonicalEvent,
  type DiscoverySource,
  type IngestionAdapter,
  type SourcePack,
  type VerificationControlProfile,
  type WebSearchProvider,
} from '@/src/features/discovery/webEvents';

const source = (
  overrides: Partial<DiscoverySource> & Pick<DiscoverySource, 'id' | 'name' | 'domain'>,
): DiscoverySource => {
  const { id, name, domain, ...rest } = overrides;
  return {
    id,
    name,
    domain,
    country: 'AU',
    region: 'SA',
    city: 'Adelaide',
    categories: ['live music'],
    authority: 'VENUE',
    tier: 'TIER_1_OFFICIAL_STRUCTURED',
    ingestionMethod: 'ICS',
    enabled: true,
    reviewStatus: 'APPROVED',
    priority: 50,
    refreshIntervalMinutes: 60,
    failureCount: 0,
    ...rest,
  };
};

const sources: readonly DiscoverySource[] = [
  source({ id: 'venue-feed', name: 'Venue feed', domain: 'events.example.au', priority: 90 }),
  source({
    id: 'tourism-api',
    name: 'Tourism API',
    domain: 'tourism.example.au',
    city: undefined,
    authority: 'TOURISM',
    ingestionMethod: 'API',
    priority: 80,
  }),
  source({
    id: 'disabled-council',
    name: 'Disabled council feed',
    domain: 'council.example.au',
    authority: 'COUNCIL',
    enabled: false,
  }),
  source({
    id: 'pending-directory',
    name: 'Pending directory',
    domain: 'pending.example.au',
    authority: 'AGGREGATOR',
    tier: 'TIER_4_WEB_DISCOVERY',
    ingestionMethod: 'WEB_SEARCH',
    reviewStatus: 'PENDING_REVIEW',
  }),
  source({
    id: 'london-venue',
    name: 'London venue',
    domain: 'events.example.uk',
    country: 'GB',
    region: 'England',
    city: 'London',
  }),
];

const packs: readonly SourcePack[] = [
  {
    id: 'adelaide',
    name: 'Adelaide Source Pack',
    country: 'AU',
    region: 'SA',
    city: 'Adelaide',
    sourceIds: ['venue-feed', 'tourism-api'],
  },
  {
    id: 'london',
    name: 'London Source Pack',
    country: 'GB',
    region: 'England',
    city: 'London',
    sourceIds: ['london-venue'],
  },
];

test('source registry returns only enabled, approved sources in geographic scope', () => {
  const registry = createSourceRegistry(sources, packs);
  const result = registry.getEnabled({
    destination: { country: 'au', region: 'sa', city: 'adelaide' },
  });

  assert.deepEqual(
    result.map((item) => item.id),
    ['venue-feed', 'tourism-api'],
  );
  assert.equal(result.some((item) => item.id === 'disabled-council'), false);
  assert.equal(result.some((item) => item.id === 'pending-directory'), false);
  assert.equal(result.some((item) => item.id === 'london-venue'), false);
});

test('source packs support different cities without changing registry logic', () => {
  const registry = createSourceRegistry(sources, packs);
  assert.deepEqual(registry.getPack('adelaide')?.sourceIds, ['venue-feed', 'tourism-api']);
  assert.deepEqual(registry.getPack('london')?.sourceIds, ['london-venue']);
  assert.deepEqual(
    registry.getEnabledForPack('adelaide').map((item) => item.id),
    ['venue-feed', 'tourism-api'],
  );
  assert.deepEqual(
    registry.getEnabledForPack('london').map((item) => item.id),
    ['london-venue'],
  );
  assert.deepEqual(
    registry
      .getEnabled({ destination: { country: 'GB', region: 'England', city: 'London' } })
      .map((item) => item.id),
    ['london-venue'],
  );
});

test('registry filters by category and ingestion method and builds an approved allowlist', () => {
  const registry = createSourceRegistry(sources);
  const query = {
    destination: { country: 'AU', region: 'SA', city: 'Adelaide' },
    categories: ['LIVE MUSIC'],
    ingestionMethods: ['ICS'] as const,
  };

  assert.deepEqual(registry.getEnabled(query).map((item) => item.id), ['venue-feed']);
  assert.deepEqual(registry.getApprovedDomains(query), ['events.example.au']);
});

test('source ingestion method selects the matching provider adapter', () => {
  const adapters: readonly IngestionAdapter[] = [
    {
      id: 'api-adapter',
      methods: ['API'],
      ingest: async () => ({
        adapterId: 'api-adapter',
        sourceId: 'unused',
        potentialEvents: [],
        retrievedAt: '2026-08-23T00:00:00.000Z',
        warnings: [],
      }),
    },
    {
      id: 'calendar-adapter',
      methods: ['ICS'],
      ingest: async () => ({
        adapterId: 'calendar-adapter',
        sourceId: 'unused',
        potentialEvents: [],
        retrievedAt: '2026-08-23T00:00:00.000Z',
        warnings: [],
      }),
    },
  ];

  assert.equal(selectIngestionAdapter(sources[0]!, adapters)?.id, 'calendar-adapter');
  assert.equal(selectIngestionAdapter(sources[1]!, adapters)?.id, 'api-adapter');
});

test('web search returns discovery-only results under an explicit result bound', async () => {
  const provider: WebSearchProvider = {
    id: 'mock-search',
    executionEnvironment: 'SERVER_ONLY',
    search: async ({ maxResults }) => ({
      providerId: 'mock-search',
      results: [
        {
          kind: 'POTENTIAL_WEB_RESULT' as const,
          title: 'Jazz tonight',
          url: 'https://events.example.au/jazz',
          snippet: 'Potential event page',
          domain: 'events.example.au',
          retrievedAt: '2026-08-23T00:00:00.000Z',
        },
      ].slice(0, maxResults),
      latencyMs: 10,
      costUnits: 1,
    }),
  };

  const response = await provider.search({
    requestId: 'request-1',
    query: 'live music Adelaide tonight',
    location: { country: 'AU', region: 'SA', city: 'Adelaide', label: 'Adelaide' },
    dateWindow: {
      startsAt: '2026-08-23T18:00:00+09:30',
      endsAt: '2026-08-23T23:00:00+09:30',
      timeZone: 'Australia/Adelaide',
    },
    categories: ['live music'],
    allowedDomains: ['events.example.au'],
    maxResults: 1,
  });

  assert.equal(provider.executionEnvironment, 'SERVER_ONLY');
  assert.equal(response.results.length, 1);
  assert.equal(response.results[0]?.kind, 'POTENTIAL_WEB_RESULT');
  assert.equal('verificationStatus' in response.results[0]!, false);
  assert.equal('opportunityScarcity' in response.results[0]!, false);
});

test('canonical events preserve independent provenance without inventing unknown fields', () => {
  const event: CanonicalEvent = {
    kind: 'EVENT',
    id: 'event-1',
    provider: 'canonical-event-index',
    name: 'Jazz at the Venue',
    tags: ['jazz'],
    startsAt: '2026-08-23T20:00:00+09:30',
    timeZone: 'Australia/Adelaide',
    attendanceMode: 'OFFLINE',
    venueName: 'Example Venue',
    sourceUrl: 'https://venue.example.au/jazz',
    sourceAuthority: 'VENUE',
    verificationStatus: 'VERIFIED',
    verificationConfidence: 0.94,
    lastVerifiedAt: '2026-08-23T04:00:00.000Z',
    eventStatus: 'SCHEDULED',
    opportunityScarcity: { score: 0.9, kind: 'ONE_OFF', remainingOccurrences: 1 },
    provenance: [
      {
        sourceId: 'official-venue',
        sourceName: 'Official venue',
        sourceUrl: 'https://venue.example.au/jazz',
        sourceAuthority: 'VENUE',
        sourceTier: 'TIER_2_OFFICIAL_WEBSITE',
        sourceRetrievedAt: '2026-08-23T03:55:00.000Z',
        provider: 'official-site-adapter',
        fieldEvidence: [],
      },
      {
        sourceId: 'ticketing',
        sourceName: 'Ticket provider',
        sourceUrl: 'https://tickets.example.au/jazz',
        sourceAuthority: 'TICKETING',
        sourceTier: 'TIER_1_OFFICIAL_STRUCTURED',
        sourceRetrievedAt: '2026-08-23T04:00:00.000Z',
        provider: 'ticket-provider',
        externalId: 'ticket-123',
        fieldEvidence: [],
      },
    ],
  };

  assert.equal(event.provenance.length, 2);
  assert.equal(event.endsAt, undefined);
  assert.equal(event.address, undefined);
});

test('verification thresholds remain versioned Result Control input, not consumer copy', () => {
  const controls: VerificationControlProfile = {
    version: 'task-4e-profile-v1',
    recommendableStatuses: ['VERIFIED'],
    minimumRecommendationConfidence: 0.85,
    aroundMeStatuses: ['VERIFIED', 'PROBABLE'],
    maximumAgeMinutesByProximity: { imminent: 15, upcoming: 120, future: 1_440 },
    authorityWeights: {
      OFFICIAL: 1,
      TICKETING: 0.95,
      TOURISM: 0.9,
      COUNCIL: 0.95,
      VENUE: 1,
      AGGREGATOR: 0.7,
      COMMUNITY: 0.45,
      UNKNOWN: 0,
    },
  };

  assert.equal(controls.version, 'task-4e-profile-v1');
  assert.equal(controls.minimumRecommendationConfidence, 0.85);
  assert.ok(controls.authorityWeights.OFFICIAL > controls.authorityWeights.AGGREGATOR);
  assert.equal(sources[0]?.authority, 'VENUE');
  assert.equal(sources[0]?.tier, 'TIER_1_OFFICIAL_STRUCTURED');
});

test('default discovery resource budget is finite and keeps web discovery bounded', () => {
  assert.ok(DEFAULT_DISCOVERY_BUDGET.maxWebSearches >= 3);
  assert.ok(DEFAULT_DISCOVERY_BUDGET.maxWebSearches <= 5);
  assert.ok(DEFAULT_DISCOVERY_BUDGET.maxResultsPerWebSearch >= 5);
  assert.ok(DEFAULT_DISCOVERY_BUDGET.maxResultsPerWebSearch <= 10);
  assert.ok(DEFAULT_DISCOVERY_BUDGET.maxPagesFetched > 0);
  assert.ok(DEFAULT_DISCOVERY_BUDGET.maxLatencyMs > 0);
  assert.ok(DEFAULT_DISCOVERY_BUDGET.maxResponseBytes > 0);
});
