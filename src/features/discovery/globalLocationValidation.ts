import type { DiscoveryCandidate } from '@/src/types/place';
import { isEventCandidate } from '@/src/types/place';
import { aroundMeReducer, createAroundMeState } from './aroundMeController';
import {
  acquireAroundMeViewport,
  type AroundMeAcquisitionResult,
} from './aroundMeAcquisition';
import type { MapViewport } from './aroundMeViewport';
import { createDoDiscoveryContext, type DiscoveryContext } from './context';
import { resolveDiscoverySearchContext, isValidGlobalCoordinates } from './destination';
import type {
  DestinationServiceResult,
  ResolvedDestination,
} from './destinationContract';
import type { DiscoveryLocation } from './locationService';
import {
  createResolvedSearchRequest,
  createSearchPlan,
} from './searchIntelligence';
import { SupabaseWebSearchGateway } from './searchIntelligence/supabaseWebSearchGateway';
import { verifyExtractedWebEvidence } from './searchIntelligence/webEvidenceVerification';
import {
  supportsWebEvidenceInspection,
  type WebSearchGateway,
  type WebSearchLead,
} from './searchIntelligence/webSearchGateway';
import type { PlannedSearchQuery } from './searchIntelligence/types';
import type { DestinationSuggestion, DiscoveryFilters } from './types';
import {
  getZonedDateKey,
  getZonedTimeKey,
  isValidIanaTimeZone,
} from './zonedWhen';

export type GlobalValidationMode = 'QUICK' | 'GLOBAL' | 'LANGUAGE_COMPARISON';

export interface GlobalValidationCity {
  readonly id: string;
  readonly city: string;
  readonly destinationQuery: string;
  readonly expectedCountryCode: string;
  readonly expectedCountryLabel: string;
  readonly expectedTimeZone: string;
  readonly localityAliases: readonly string[];
  readonly expectedRegion?: string;
  readonly density: 'HIGH' | 'MEDIUM' | 'LOW';
  readonly reasons: readonly string[];
}

export const GLOBAL_VALIDATION_CITIES = [
  { id: 'adelaide', city: 'Adelaide', destinationQuery: 'Adelaide, Australia', expectedCountryCode: 'AU', expectedCountryLabel: 'Australia', expectedTimeZone: 'Australia/Adelaide', localityAliases: ['Adelaide'], expectedRegion: 'South Australia', density: 'LOW', reasons: ['home regression', 'Southern Hemisphere', 'lower density'] },
  { id: 'melbourne', city: 'Melbourne', destinationQuery: 'Melbourne, Victoria, Australia', expectedCountryCode: 'AU', expectedCountryLabel: 'Australia', expectedTimeZone: 'Australia/Melbourne', localityAliases: ['Melbourne'], expectedRegion: 'Victoria', density: 'MEDIUM', reasons: ['same-name ambiguity', 'Southern Hemisphere', 'high supply'] },
  { id: 'london', city: 'London', destinationQuery: 'London, United Kingdom', expectedCountryCode: 'GB', expectedCountryLabel: 'United Kingdom', expectedTimeZone: 'Europe/London', localityAliases: ['London'], expectedRegion: 'England', density: 'HIGH', reasons: ['same-name ambiguity', 'daylight saving', 'dense metro'] },
  { id: 'new-york', city: 'New York City', destinationQuery: 'New York City, United States', expectedCountryCode: 'US', expectedCountryLabel: 'United States', expectedTimeZone: 'America/New_York', localityAliases: ['New York', 'New York City'], expectedRegion: 'New York', density: 'HIGH', reasons: ['dense metro', 'device-market isolation', 'daylight saving'] },
  { id: 'toronto', city: 'Toronto', destinationQuery: 'Toronto, Canada', expectedCountryCode: 'CA', expectedCountryLabel: 'Canada', expectedTimeZone: 'America/Toronto', localityAliases: ['Toronto'], expectedRegion: 'Ontario', density: 'MEDIUM', reasons: ['North America', 'province metadata', 'daylight saving'] },
  { id: 'auckland', city: 'Auckland', destinationQuery: 'Auckland, New Zealand', expectedCountryCode: 'NZ', expectedCountryLabel: 'New Zealand', expectedTimeZone: 'Pacific/Auckland', localityAliases: ['Auckland'], density: 'MEDIUM', reasons: ['Southern Hemisphere', 'island market', 'daylight saving'] },
  { id: 'singapore', city: 'Singapore', destinationQuery: 'Singapore', expectedCountryCode: 'SG', expectedCountryLabel: 'Singapore', expectedTimeZone: 'Asia/Singapore', localityAliases: ['Singapore'], density: 'HIGH', reasons: ['city-state', 'dense metro', 'no daylight saving'] },
  { id: 'tokyo', city: 'Tokyo', destinationQuery: 'Tokyo, Japan', expectedCountryCode: 'JP', expectedCountryLabel: 'Japan', expectedTimeZone: 'Asia/Tokyo', localityAliases: ['Tokyo', '東京都'], density: 'HIGH', reasons: ['non-Latin script', 'dense metro', 'no daylight saving'] },
  { id: 'berlin', city: 'Berlin', destinationQuery: 'Berlin, Germany', expectedCountryCode: 'DE', expectedCountryLabel: 'Germany', expectedTimeZone: 'Europe/Berlin', localityAliases: ['Berlin'], density: 'MEDIUM', reasons: ['non-English market', 'daylight saving', 'European events'] },
  { id: 'sao-paulo', city: 'São Paulo', destinationQuery: 'São Paulo, Brazil', expectedCountryCode: 'BR', expectedCountryLabel: 'Brazil', expectedTimeZone: 'America/Sao_Paulo', localityAliases: ['São Paulo', 'Sao Paulo'], expectedRegion: 'São Paulo', density: 'HIGH', reasons: ['diacritics', 'Latin America', 'device-market isolation'] },
  { id: 'mexico-city', city: 'Mexico City', destinationQuery: 'Mexico City, Mexico', expectedCountryCode: 'MX', expectedCountryLabel: 'Mexico', expectedTimeZone: 'America/Mexico_City', localityAliases: ['Mexico City', 'Ciudad de México'], density: 'HIGH', reasons: ['Spanish language', 'Latin America', 'dense metro'] },
  { id: 'cape-town', city: 'Cape Town', destinationQuery: 'Cape Town, South Africa', expectedCountryCode: 'ZA', expectedCountryLabel: 'South Africa', expectedTimeZone: 'Africa/Johannesburg', localityAliases: ['Cape Town'], expectedRegion: 'Western Cape', density: 'MEDIUM', reasons: ['Africa', 'tourism-heavy', 'Southern Hemisphere'] },
  { id: 'dubai', city: 'Dubai', destinationQuery: 'Dubai, United Arab Emirates', expectedCountryCode: 'AE', expectedCountryLabel: 'United Arab Emirates', expectedTimeZone: 'Asia/Dubai', localityAliases: ['Dubai', 'دبي'], density: 'HIGH', reasons: ['Arabic script', 'tourism-heavy', 'no daylight saving'] },
  { id: 'reykjavik', city: 'Reykjavík', destinationQuery: 'Reykjavík, Iceland', expectedCountryCode: 'IS', expectedCountryLabel: 'Iceland', expectedTimeZone: 'Atlantic/Reykjavik', localityAliases: ['Reykjavík', 'Reykjavik'], density: 'LOW', reasons: ['diacritics', 'small market', 'sparse supply'] },
] as const satisfies readonly GlobalValidationCity[];

export const QUICK_GLOBAL_CITY_IDS = ['adelaide', 'melbourne', 'london'] as const;
export const MULTILINGUAL_COMPARISON_CITY_IDS = ['tokyo', 'berlin', 'sao-paulo', 'mexico-city'] as const;
export const GLOBAL_VALIDATION_COUNTRY_COUNT = new Set(
  GLOBAL_VALIDATION_CITIES.map(({ expectedCountryCode }) => expectedCountryCode),
).size;
export const MAX_BASIC_GLOBAL_WEB_CALLS_PER_CITY = 1;
export const MAX_BASIC_AROUND_ME_ACQUISITIONS_PER_CITY = 1;

const normalize = (value: string): string => value
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase()
  .replace(/[^a-z0-9\p{L}]+/gu, ' ')
  .trim();

const cityForId = (id: string): GlobalValidationCity | undefined =>
  GLOBAL_VALIDATION_CITIES.find((city) => city.id === id);

export const citiesForGlobalValidationMode = (
  mode: GlobalValidationMode,
): readonly GlobalValidationCity[] => {
  if (mode === 'GLOBAL') return GLOBAL_VALIDATION_CITIES;
  const ids = mode === 'QUICK'
    ? QUICK_GLOBAL_CITY_IDS
    : [...QUICK_GLOBAL_CITY_IDS, ...MULTILINGUAL_COMPARISON_CITY_IDS];
  return ids.flatMap((id) => cityForId(id) ?? []);
};

export const selectGlobalValidationSuggestion = (
  suggestions: readonly DestinationSuggestion[],
  city: GlobalValidationCity,
): DestinationSuggestion | undefined => suggestions
  .map((suggestion) => {
    const main = normalize(suggestion.mainText);
    const label = normalize(`${suggestion.label} ${suggestion.secondaryText ?? ''}`);
    const aliasMatch = city.localityAliases.some((alias) => main === normalize(alias));
    const countryMatch = label.includes(normalize(city.expectedCountryLabel));
    const regionMatch = city.expectedRegion ? label.includes(normalize(city.expectedRegion)) : false;
    return { suggestion, score: (aliasMatch ? 100 : 0) + (countryMatch ? 40 : 0) + (regionMatch ? 20 : 0) };
  })
  .filter(({ score }) => score > 0)
  .sort((left, right) => right.score - left.score)[0]?.suggestion;

export interface GlobalLocationValidationDependencies {
  readonly searchDestinations: (query: string) => Promise<DestinationServiceResult<DestinationSuggestion[]>>;
  readonly resolveDestination: (placeId: string) => Promise<DestinationServiceResult<ResolvedDestination>>;
  readonly createGateway: (context: DiscoveryContext) => WebSearchGateway;
  readonly acquireAroundMe: typeof acquireAroundMeViewport;
  readonly now: () => Date;
}

const defaultDependencies: GlobalLocationValidationDependencies = {
  searchDestinations: async (query) => {
    const service = await import('./destinationService');
    return service.searchDestinations(query);
  },
  resolveDestination: async (placeId) => {
    const service = await import('./destinationService');
    return service.resolveDestination(placeId);
  },
  createGateway: (context) => new SupabaseWebSearchGateway({ context }),
  acquireAroundMe: acquireAroundMeViewport,
  now: () => new Date(),
};

export interface ValidatedGlobalDestination {
  readonly destination: ResolvedDestination;
  readonly countryCorrect: boolean;
  readonly countryLabelCorrect: boolean;
  readonly timeZoneCorrect: boolean;
  readonly localityCorrect: boolean;
  readonly regionCorrect: boolean;
  readonly coordinatesValid: boolean;
  readonly placeIdentityValid: boolean;
  readonly regionPresent: boolean;
}

export const validateGlobalDestination = (
  destination: ResolvedDestination,
  city: GlobalValidationCity,
): ValidatedGlobalDestination => ({
  destination,
  countryCorrect: destination.countryCode === city.expectedCountryCode,
  countryLabelCorrect: normalize(destination.countryLabel ?? '') === normalize(city.expectedCountryLabel),
  timeZoneCorrect: destination.timeZone === city.expectedTimeZone && isValidIanaTimeZone(destination.timeZone),
  localityCorrect: city.localityAliases.some((alias) =>
    normalize(destination.localityLabel ?? destination.label.split(',')[0] ?? '') === normalize(alias)),
  coordinatesValid: isValidGlobalCoordinates(destination.latitude, destination.longitude),
  placeIdentityValid: Boolean(destination.placeId.trim()),
  regionPresent: Boolean(destination.regionLabel?.trim()),
  regionCorrect: city.expectedRegion
    ? normalize(destination.regionLabel ?? '') === normalize(city.expectedRegion)
    : true,
});

const resolveValidationDestination = async (
  city: GlobalValidationCity,
  dependencies: GlobalLocationValidationDependencies,
): Promise<ValidatedGlobalDestination | undefined> => {
  const suggestions = await dependencies.searchDestinations(city.destinationQuery);
  if (!suggestions.ok) return undefined;
  const selected = selectGlobalValidationSuggestion(suggestions.value, city);
  if (!selected) return undefined;
  const resolved = await dependencies.resolveDestination(selected.placeId);
  if (!resolved.ok) return undefined;
  return {
    ...validateGlobalDestination(resolved.value, city),
    placeIdentityValid: resolved.value.placeId === selected.placeId,
  };
};

const filtersForDestination = (
  destination: ResolvedDestination,
  now: Date,
): DiscoveryFilters => ({
  location: destination,
  timeMode: 'NOW',
  requestedLocalDate: getZonedDateKey(now, destination.timeZone),
  requestedLocalTime: getZonedTimeKey(now, destination.timeZone),
  requestedDateTime: now.toISOString(),
  availability: 'flexible',
  budget: 'flexible',
  partySize: 'two',
  age: 'any',
});

const destinationContext = async (
  destination: ResolvedDestination,
  now: Date,
): Promise<DiscoveryContext | undefined> => {
  const searchContext = await resolveDiscoverySearchContext(destination, {
    getCurrentLocation: async () => undefined,
    resolveCurrentTimeZone: async () => undefined,
  });
  return searchContext
    ? createDoDiscoveryContext(searchContext, 'live music tonight', filtersForDestination(destination, now))
    : undefined;
};

const touristDomain = (domain: string): boolean =>
  /tripadvisor|lonelyplanet|viator|getyourguide|timeout|tourism|visit[a-z]/i.test(domain);

const hasLocalLanguageSignal = (title: string): boolean => /[^\x00-\x7F]/.test(title);

export type GlobalSearchValidationStatus =
  | 'HEALTHY'
  | 'LOW_COVERAGE'
  | 'MARKET_MISMATCH'
  | 'RESOLUTION_FAILED'
  | 'PROVIDER_FAILED';

export interface GlobalSearchValidationResult {
  readonly cityId: string;
  readonly city: string;
  readonly expectedCountryCode: string;
  readonly locality?: string;
  readonly region?: string;
  readonly country?: string;
  readonly countryCode?: string;
  readonly timeZone?: string;
  readonly freshnessFilter: 'pd' | 'pw';
  readonly status: GlobalSearchValidationStatus;
  readonly countryCorrect: boolean;
  readonly countryLabelCorrect: boolean;
  readonly timeZoneCorrect: boolean;
  readonly localityCorrect: boolean;
  readonly regionCorrect: boolean;
  readonly coordinatesValid: boolean;
  readonly placeIdentityValid: boolean;
  readonly resultCount: number;
  readonly latencyMs: number;
  readonly topDomains: readonly string[];
  readonly topTitles: readonly string[];
  readonly publishedAtCount: number;
  readonly structuredEventCount: number;
  readonly approvedSourceCount: number;
  readonly unapprovedSourceCount: number;
  readonly temporalConsistentCount: number;
  readonly temporalConflictCount: number;
  readonly verifiedEventCount: number;
  readonly localLanguageTitleCount: number;
  readonly touristBiasDomainCount: number;
  readonly callCount: number;
  readonly errorCode?: string;
}

const emptySearchResult = (
  city: GlobalValidationCity,
  freshnessFilter: 'pd' | 'pw',
  status: GlobalSearchValidationStatus,
): GlobalSearchValidationResult => ({
  cityId: city.id,
  city: city.city,
  expectedCountryCode: city.expectedCountryCode,
  freshnessFilter,
  status,
  countryCorrect: false,
  countryLabelCorrect: false,
  timeZoneCorrect: false,
  localityCorrect: false,
  regionCorrect: false,
  coordinatesValid: false,
  placeIdentityValid: false,
  resultCount: 0,
  latencyMs: 0,
  topDomains: [],
  topTitles: [],
  publishedAtCount: 0,
  structuredEventCount: 0,
  approvedSourceCount: 0,
  unapprovedSourceCount: 0,
  temporalConsistentCount: 0,
  temporalConflictCount: 0,
  verifiedEventCount: 0,
  localLanguageTitleCount: 0,
  touristBiasDomainCount: 0,
  callCount: 0,
});

const queryWithFreshness = (
  query: PlannedSearchQuery,
  freshness: 'LIVE' | 'RECENT',
): PlannedSearchQuery => ({
  ...query,
  id: `${query.id}-global-${freshness.toLocaleLowerCase()}`,
  freshnessRequirement: freshness,
});

const distinct = (values: readonly string[]): string[] => [...new Set(values)];

const runSearchVariant = async (
  city: GlobalValidationCity,
  resolved: ValidatedGlobalDestination,
  freshness: 'LIVE' | 'RECENT',
  inspectEvidence: boolean,
  dependencies: GlobalLocationValidationDependencies,
): Promise<GlobalSearchValidationResult> => {
  const freshnessFilter = freshness === 'LIVE' ? 'pd' : 'pw';
  if (!resolved.countryCorrect) {
    return {
      ...emptySearchResult(city, freshnessFilter, 'MARKET_MISMATCH'),
      locality: resolved.destination.localityLabel,
      region: resolved.destination.regionLabel,
      country: resolved.destination.countryLabel,
      countryCode: resolved.destination.countryCode,
      timeZone: resolved.destination.timeZone,
      countryCorrect: resolved.countryCorrect,
      countryLabelCorrect: resolved.countryLabelCorrect,
      timeZoneCorrect: resolved.timeZoneCorrect,
      localityCorrect: resolved.localityCorrect,
      regionCorrect: resolved.regionCorrect,
      coordinatesValid: resolved.coordinatesValid,
      placeIdentityValid: resolved.placeIdentityValid,
    };
  }
  const now = dependencies.now();
  const context = await destinationContext(resolved.destination, now);
  if (!context) return emptySearchResult(city, freshnessFilter, 'RESOLUTION_FAILED');
  const request = createResolvedSearchRequest('live music tonight', context, 'QUICK', now);
  const planned = createSearchPlan(request).plannedQueries[0];
  if (!planned) return emptySearchResult(city, freshnessFilter, 'RESOLUTION_FAILED');
  const gateway = dependencies.createGateway(context);
  const query = queryWithFreshness(planned, freshness);
  const inspected = inspectEvidence && supportsWebEvidenceInspection(gateway)
    ? await gateway.inspectStructuredEvents(query)
    : undefined;
  const gatewayResult = inspected ?? await gateway.search(query);
  const verified = inspected
    ? verifyExtractedWebEvidence({
        inspections: inspected.inspections,
        timeWindows: request.resolvedTimeWindows,
        freshnessPolicy: request.freshnessPolicy,
        discoveryIntents: request.discoveryIntents,
        originalQuery: request.originalQuery,
        coarseLocality: context.coarseLocality,
        now,
      })
    : undefined;
  const leads: readonly WebSearchLead[] = gatewayResult.leads;
  const pageOutcomes = verified?.pageOutcomes ?? [];
  const resultCount = leads.length;
  const status: GlobalSearchValidationStatus = gatewayResult.status !== 'SUCCESS'
    ? 'PROVIDER_FAILED'
    : resultCount < 2
      ? 'LOW_COVERAGE'
      : 'HEALTHY';
  return {
    cityId: city.id,
    city: city.city,
    expectedCountryCode: city.expectedCountryCode,
    locality: resolved.destination.localityLabel,
    region: resolved.destination.regionLabel,
    country: resolved.destination.countryLabel,
    countryCode: resolved.destination.countryCode,
    timeZone: resolved.destination.timeZone,
    freshnessFilter,
    status,
    countryCorrect: resolved.countryCorrect,
    countryLabelCorrect: resolved.countryLabelCorrect,
    timeZoneCorrect: resolved.timeZoneCorrect,
    localityCorrect: resolved.localityCorrect,
    regionCorrect: resolved.regionCorrect,
    coordinatesValid: resolved.coordinatesValid,
    placeIdentityValid: resolved.placeIdentityValid,
    resultCount,
    latencyMs: gatewayResult.latencyMs,
    topDomains: distinct(leads.slice(0, 5).map(({ sourceDomain }) => sourceDomain)),
    topTitles: leads.slice(0, 5).map(({ title }) => title),
    publishedAtCount: leads.filter(({ publishedAt }) => Boolean(publishedAt)).length,
    structuredEventCount: verified?.diagnostics.structuredEventCount ?? 0,
    approvedSourceCount: new Set(pageOutcomes
      .filter(({ legalUsageStatus, structuredEventCount }) => legalUsageStatus === 'APPROVED' && structuredEventCount > 0)
      .map(({ sourceUrl }) => sourceUrl)).size,
    unapprovedSourceCount: verified?.diagnostics.sourceNotApprovedCount ?? 0,
    temporalConsistentCount: verified?.diagnostics.temporalConsistentCount ?? 0,
    temporalConflictCount: verified?.diagnostics.temporalConflictCount ?? 0,
    verifiedEventCount: verified?.diagnostics.verifiedCount ?? 0,
    localLanguageTitleCount: leads.filter(({ title }) => hasLocalLanguageSignal(title)).length,
    touristBiasDomainCount: leads.filter(({ sourceDomain }) => touristDomain(sourceDomain)).length,
    callCount: 1,
    ...(gatewayResult.errorCode ? { errorCode: gatewayResult.errorCode } : {}),
  };
};

export const runGlobalSearchValidation = async (
  mode: GlobalValidationMode,
  dependencies: GlobalLocationValidationDependencies = defaultDependencies,
): Promise<readonly GlobalSearchValidationResult[]> => {
  const output: GlobalSearchValidationResult[] = [];
  for (const city of citiesForGlobalValidationMode(mode)) {
    const resolved = await resolveValidationDestination(city, dependencies);
    const variants: readonly ('LIVE' | 'RECENT')[] = mode === 'GLOBAL' ? ['LIVE'] : ['LIVE', 'RECENT'];
    if (!resolved) {
      variants.forEach((freshness) => output.push(emptySearchResult(
        city,
        freshness === 'LIVE' ? 'pd' : 'pw',
        'RESOLUTION_FAILED',
      )));
      continue;
    }
    for (const freshness of variants) {
      output.push(await runSearchVariant(city, resolved, freshness, mode !== 'GLOBAL', dependencies));
    }
  }
  return output;
};

export interface AroundMeStabilityResult {
  readonly candidateCount: number;
  readonly uniqueProviderIdentityCount: number;
  readonly duplicateProviderIdentityCount: number;
  readonly sequentialSelectionsTested: number;
  readonly candidateArrayStable: boolean;
  readonly selectedCandidateVisible: boolean;
  readonly panRetainsCandidates: boolean;
  readonly materialPanShowsRefresh: boolean;
}

const identityFor = (candidate: DiscoveryCandidate): string => `${candidate.provider}:${candidate.providerId}`;

export const evaluateAroundMeStability = (
  candidates: readonly DiscoveryCandidate[],
  viewport: MapViewport,
  selectionLimit = 30,
): AroundMeStabilityResult => {
  let state = aroundMeReducer(createAroundMeState(viewport), {
    type: 'load-committed',
    viewport,
    candidates: [...candidates],
  });
  const original = state.candidates;
  const identities = state.candidates.map(identityFor);
  const selections = identities.slice(0, selectionLimit);
  let candidateArrayStable = true;
  selections.forEach((candidateId) => {
    state = aroundMeReducer(state, { type: 'select-candidate', candidateId });
    candidateArrayStable &&= state.candidates === original && state.candidates.map(identityFor).join('|') === identities.join('|');
  });
  const selectedCandidateVisible = selections.length === 0 || Boolean(
    state.selectedCandidateId && state.candidates.some((candidate) => identityFor(candidate) === state.selectedCandidateId),
  );
  const moved = { ...viewport, longitude: viewport.longitude + Math.max(0.05, viewport.longitudeDelta) };
  state = aroundMeReducer(state, { type: 'viewport-settled', viewport: moved, live: true });
  return {
    candidateCount: candidates.length,
    uniqueProviderIdentityCount: new Set(identities).size,
    duplicateProviderIdentityCount: identities.length - new Set(identities).size,
    sequentialSelectionsTested: selections.length,
    candidateArrayStable,
    selectedCandidateVisible,
    panRetainsCandidates: state.candidates === original,
    materialPanShowsRefresh: state.searchAreaDirty,
  };
};

export interface GlobalAroundMeValidationResult extends AroundMeStabilityResult {
  readonly cityId: string;
  readonly city: string;
  readonly countryCode?: string;
  readonly timeZone?: string;
  readonly status: 'HEALTHY' | 'ZERO_RESULT' | 'MARKET_MISMATCH' | 'RESOLUTION_FAILED' | 'PROVIDER_FAILED';
  readonly locationAuthority: 'device';
  readonly coordinatesValid: boolean;
  readonly openNowEligibleCount: number;
  readonly latencyMs: number;
  readonly nonLatinTitleCount: number;
  readonly longTitleRiskCount: number;
  readonly density: 'ZERO' | 'SPARSE' | 'NORMAL' | 'DENSE';
  readonly acquisitionCount: number;
}

export const runGlobalAroundMeValidation = async (
  dependencies: GlobalLocationValidationDependencies = defaultDependencies,
): Promise<readonly GlobalAroundMeValidationResult[]> => {
  const output: GlobalAroundMeValidationResult[] = [];
  for (const city of GLOBAL_VALIDATION_CITIES) {
    const resolved = await resolveValidationDestination(city, dependencies);
    if (!resolved) {
      output.push({
        ...evaluateAroundMeStability([], { latitude: 0, longitude: 0, latitudeDelta: 0.08, longitudeDelta: 0.08 }),
        cityId: city.id,
        city: city.city,
        status: 'RESOLUTION_FAILED',
        locationAuthority: 'device',
        coordinatesValid: false,
        openNowEligibleCount: 0,
        latencyMs: 0,
        nonLatinTitleCount: 0,
        longTitleRiskCount: 0,
        density: 'ZERO',
        acquisitionCount: 0,
      });
      continue;
    }
    if (!resolved.countryCorrect) {
      output.push({
        ...evaluateAroundMeStability([], { latitude: 0, longitude: 0, latitudeDelta: 0.08, longitudeDelta: 0.08 }),
        cityId: city.id,
        city: city.city,
        countryCode: resolved.destination.countryCode,
        timeZone: resolved.destination.timeZone,
        status: 'MARKET_MISMATCH',
        locationAuthority: 'device',
        coordinatesValid: resolved.coordinatesValid,
        openNowEligibleCount: 0,
        latencyMs: 0,
        nonLatinTitleCount: 0,
        longTitleRiskCount: 0,
        density: 'ZERO',
        acquisitionCount: 0,
      });
      continue;
    }
    const physicalLocation: DiscoveryLocation = {
      latitude: resolved.destination.latitude,
      longitude: resolved.destination.longitude,
      source: 'device',
      label: 'Current location',
    };
    const viewport: MapViewport = {
      latitude: resolved.destination.latitude,
      longitude: resolved.destination.longitude,
      latitudeDelta: 0.08,
      longitudeDelta: 0.08,
    };
    const startedAt = Date.now();
    let acquisition: AroundMeAcquisitionResult;
    try {
      acquisition = await dependencies.acquireAroundMe({
        viewport,
        physicalLocation,
        deviceTimeZone: resolved.destination.timeZone,
        requestedAt: dependencies.now(),
      });
    } catch {
      output.push({
        ...evaluateAroundMeStability([], viewport),
        cityId: city.id,
        city: city.city,
        countryCode: resolved.destination.countryCode,
        timeZone: resolved.destination.timeZone,
        status: 'PROVIDER_FAILED',
        locationAuthority: 'device',
        coordinatesValid: resolved.coordinatesValid,
        openNowEligibleCount: 0,
        latencyMs: Date.now() - startedAt,
        nonLatinTitleCount: 0,
        longTitleRiskCount: 0,
        density: 'ZERO',
        acquisitionCount: 1,
      });
      continue;
    }
    const candidates = [...acquisition.candidates];
    const stability = evaluateAroundMeStability(candidates, viewport);
    const density = candidates.length === 0 ? 'ZERO' : candidates.length < 6 ? 'SPARSE' : candidates.length >= 30 ? 'DENSE' : 'NORMAL';
    output.push({
      ...stability,
      cityId: city.id,
      city: city.city,
      countryCode: resolved.destination.countryCode,
      timeZone: acquisition.timeZone,
      status: acquisition.providerHealth === 'UNAVAILABLE'
        ? 'PROVIDER_FAILED'
        : candidates.length === 0 ? 'ZERO_RESULT' : 'HEALTHY',
      locationAuthority: 'device',
      coordinatesValid: resolved.coordinatesValid,
      openNowEligibleCount: candidates.filter((candidate) =>
        isEventCandidate(candidate) || candidate.isOpen === true).length,
      latencyMs: Date.now() - startedAt,
      nonLatinTitleCount: candidates.filter(({ name }) => hasLocalLanguageSignal(name)).length,
      longTitleRiskCount: candidates.filter(({ name }) => name.length > 60).length,
      density,
      acquisitionCount: 1,
    });
  }
  return output;
};

const median = (values: readonly number[]): number => {
  if (!values.length) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : Math.round((sorted[middle - 1]! + sorted[middle]!) / 2);
};

export const summarizeGlobalSearchValidation = (results: readonly GlobalSearchValidationResult[]) => ({
  citiesAttempted: new Set(results.map(({ cityId }) => cityId)).size,
  citiesCorrectlyResolved: new Set(results.filter(({ localityCorrect, regionCorrect, coordinatesValid, placeIdentityValid }) =>
    localityCorrect && regionCorrect && coordinatesValid && placeIdentityValid).map(({ cityId }) => cityId)).size,
  countriesCorrectlyRouted: new Set(results.filter(({ countryCorrect, countryLabelCorrect }) =>
    countryCorrect && countryLabelCorrect).map(({ cityId }) => cityId)).size,
  timeZonesCorrectlyResolved: new Set(results.filter(({ timeZoneCorrect }) => timeZoneCorrect).map(({ cityId }) => cityId)).size,
  webSearchHealthyCount: results.filter(({ status }) => status === 'HEALTHY').length,
  webSearchLowCoverageCount: results.filter(({ status }) => status === 'LOW_COVERAGE').length,
  marketMismatchCount: results.filter(({ status }) => status === 'MARKET_MISMATCH').length,
  medianLatencyMs: median(results.map(({ latencyMs }) => latencyMs)),
  worstLatencyMs: Math.max(0, ...results.map(({ latencyMs }) => latencyMs)),
  localLanguageTitleCount: results.reduce((sum, item) => sum + item.localLanguageTitleCount, 0),
  touristBiasDomainCount: results.reduce((sum, item) => sum + item.touristBiasDomainCount, 0),
});

export const summarizeGlobalAroundMeValidation = (results: readonly GlobalAroundMeValidationResult[]) => ({
  citiesAttempted: results.length,
  healthyCount: results.filter(({ status }) => status === 'HEALTHY').length,
  zeroResultCount: results.filter(({ status }) => status === 'ZERO_RESULT').length,
  providerFailureCount: results.filter(({ status }) => status === 'PROVIDER_FAILED').length,
  marketMismatchCount: results.filter(({ status }) => status === 'MARKET_MISMATCH').length,
  medianLatencyMs: median(results.map(({ latencyMs }) => latencyMs)),
  worstLatencyMs: Math.max(0, ...results.map(({ latencyMs }) => latencyMs)),
  stableSelectionCount: results.filter(({ candidateArrayStable, selectedCandidateVisible }) =>
    candidateArrayStable && selectedCandidateVisible).length,
});
