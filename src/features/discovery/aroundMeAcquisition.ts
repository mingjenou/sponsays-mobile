import type { DiscoveryCandidate } from '@/src/types/place';
import {
  createEligibilityContextFromDiscovery,
} from '@/src/features/recommendations/eligibility';
import { buildResultControlledPool } from '@/src/features/recommendations/resultControls';
import {
  findActivityCandidate,
  retainActivityCandidates,
  type ActivityCandidate,
} from './activityCandidate';
import { createMapViewportDiscoveryContext, type DiscoveryContext } from './context';
import {
  createMapViewportSearchContext,
  selectMapViewportTimeZone,
} from './destination';
import type { EventIntelligenceProvider } from './eventIntelligence';
import type { EnvironmentalContext, EnvironmentalContextProvider } from './environmentalContext';
import { distanceInKm } from './googlePlaces';
import type { DiscoveryLocation } from './locationService';
import type { MapIntelligenceProvider, SemanticGroundingStatus } from './mapIntelligence';
import type { ProviderHealth } from './providerTypes';
import { CURRENT_LOCATION_DISCOVERY_PROFILE } from './nearbyPlaces';
import {
  AROUND_ME_EVENT_HORIZON_MINUTES,
  createAroundMeOpportunityDiagnostics,
  MAX_AROUND_ME_VISIBLE_CANDIDATES,
  toNearbyViewportRequest,
  type MapViewport,
} from './aroundMeViewport';
import {
  createWhatsOnNowTrace,
  DEFAULT_WHATS_ON_NOW_CONTROLS,
} from './whatsOnNow';

export interface AroundMeAcquisitionInput {
  readonly viewport: MapViewport;
  readonly physicalLocation: DiscoveryLocation;
  readonly deviceTimeZone?: string;
  readonly requestedAt?: Date;
  readonly isCancelled?: () => boolean;
}

export interface AroundMeAcquisitionDependencies {
  readonly resolveTimeZone: (latitude: number, longitude: number) => Promise<string | undefined>;
  readonly mapProvider: MapIntelligenceProvider;
  readonly eventProvider: EventIntelligenceProvider;
  readonly environmentalProvider?: EnvironmentalContextProvider;
}

export interface AroundMeAcquisitionResult {
  readonly candidates: readonly DiscoveryCandidate[];
  readonly canonicalCandidates: readonly ActivityCandidate[];
  readonly environmentalContext?: EnvironmentalContext;
  readonly rawCandidates: readonly DiscoveryCandidate[];
  readonly providerHealth: ProviderHealth;
  readonly discoveryContext?: DiscoveryContext;
  readonly decisionInstantIso?: string;
  readonly timeZone?: string;
  readonly semanticGrounding: SemanticGroundingStatus;
  readonly diagnostics: Readonly<Record<string, unknown>>;
  readonly providerMessages: readonly string[];
}

const loadProductionDependencies = async (): Promise<AroundMeAcquisitionDependencies> => {
  const [
    { resolveLocationTimeZone },
    { googleMapsIntelligenceProvider },
    { ticketmasterEventIntelligenceProvider },
    { supabaseEnvironmentalContextProvider },
  ] = await Promise.all([
    import('./destinationService'),
    import('./mapIntelligence'),
    import('./eventIntelligence'),
    import('./supabaseEnvironmentalContextProvider'),
  ]);
  return {
    resolveTimeZone: async (latitude, longitude) => {
      const result = await resolveLocationTimeZone(latitude, longitude);
      return result.ok ? result.value : undefined;
    },
    mapProvider: googleMapsIntelligenceProvider,
    eventProvider: ticketmasterEventIntelligenceProvider,
    environmentalProvider: supabaseEnvironmentalContextProvider,
  };
};

const combinedProviderHealth = (
  places: ProviderHealth,
  events: ProviderHealth,
): ProviderHealth => places === 'HEALTHY' && events === 'HEALTHY'
  ? 'HEALTHY'
  : places === 'UNAVAILABLE' && events === 'UNAVAILABLE'
    ? 'UNAVAILABLE'
    : 'DEGRADED';

/** Shared production acquisition path. Test/dev callers may inject location/provider dependencies. */
export const acquireAroundMeViewport = async (
  {
    viewport,
    physicalLocation,
    deviceTimeZone,
    requestedAt,
    isCancelled,
  }: AroundMeAcquisitionInput,
  dependencies?: AroundMeAcquisitionDependencies,
): Promise<AroundMeAcquisitionResult> => {
  const activeDependencies = dependencies ?? await loadProductionDependencies();
  const contextRequestedAt = new Date((requestedAt ?? new Date()).getTime());
  const decisionInstantIso = Number.isFinite(contextRequestedAt.getTime())
    ? contextRequestedAt.toISOString()
    : undefined;
  const nearbyRequest = toNearbyViewportRequest(viewport);
  const serverTimeZone = await activeDependencies.resolveTimeZone(viewport.latitude, viewport.longitude);
  if (isCancelled?.()) {
    return {
      candidates: [],
      canonicalCandidates: [],
      rawCandidates: [],
      providerHealth: 'UNAVAILABLE',
      ...(decisionInstantIso ? { decisionInstantIso } : {}),
      semanticGrounding: 'disabled',
      diagnostics: { cancelled: true },
      providerMessages: [],
    };
  }
  const matchesPhysicalCenter = physicalLocation.source === 'device' && distanceInKm(
    viewport.latitude,
    viewport.longitude,
    physicalLocation.latitude,
    physicalLocation.longitude,
  ) <= 1;
  const resolvedTimeZone = selectMapViewportTimeZone({
    serverTimeZone,
    matchesPhysicalCenter,
    deviceTimeZone,
  });
  const searchContext = resolvedTimeZone
    ? createMapViewportSearchContext(viewport.latitude, viewport.longitude, resolvedTimeZone)
    : undefined;
  const discoveryContext = searchContext
    && decisionInstantIso
    ? createMapViewportDiscoveryContext(searchContext, decisionInstantIso)
    : undefined;
  const intelligenceOptions = {
    radiusMeters: nearbyRequest.radiusMeters!,
    availabilityMinutes: AROUND_ME_EVENT_HORIZON_MINUTES,
    nowWindowMinutes: DEFAULT_WHATS_ON_NOW_CONTROLS.nowWindowMinutes,
  };
  const [places, events, environment] = discoveryContext
    ? await Promise.all([
        activeDependencies.mapProvider.discoverStructured(discoveryContext, {
          ...intelligenceOptions,
          maxCandidates: nearbyRequest.maxCandidates!,
          strategy: 'broad_nearby',
          nearbyProfile: CURRENT_LOCATION_DISCOVERY_PROFILE,
        }),
        activeDependencies.eventProvider.discover(discoveryContext, {
          ...intelligenceOptions,
          maxCandidates: 10,
        }),
        activeDependencies.environmentalProvider?.getContext(
          discoveryContext.searchCenter,
          discoveryContext.requestedDateTime,
        ) ?? Promise.resolve(undefined),
      ])
    : [{
        candidates: [],
        health: 'UNAVAILABLE' as const,
        semanticGrounding: 'disabled' as const,
        message: "Couldn't confirm the map's local time.",
      }, {
        candidates: [],
        health: 'UNAVAILABLE' as const,
        message: "Couldn't confirm the map's local time.",
      }, undefined];
  const rawCandidates: DiscoveryCandidate[] = [...places.candidates, ...events.candidates];
  const evaluatedAt = new Date(contextRequestedAt.getTime());
  const canonicalCandidates = decisionInstantIso
    ? retainActivityCandidates([], rawCandidates, decisionInstantIso)
    : [];
  const controlledPool = discoveryContext
    ? buildResultControlledPool(
        rawCandidates,
        createEligibilityContextFromDiscovery(discoveryContext, {
          availabilityMinutes: AROUND_ME_EVENT_HORIZON_MINUTES,
          maximumDistanceKm: nearbyRequest.radiusMeters! / 1_000,
          evidenceObservedAt: evaluatedAt.toISOString(),
          now: evaluatedAt,
        }),
        {
          evidenceFor: (candidate) => ({
            activityCandidate: findActivityCandidate(canonicalCandidates, candidate),
            environmentalContext: environment,
            environmentalAssessmentRequired: true,
          }),
        },
      )
    : undefined;
  const providerHealth = combinedProviderHealth(places.health, events.health);
  const eligibilityDiagnostics = controlledPool?.diagnostics ?? {};
  return {
    candidates: controlledPool?.eligibleCandidates.slice(0, MAX_AROUND_ME_VISIBLE_CANDIDATES) ?? [],
    canonicalCandidates,
    ...(environment ? { environmentalContext: environment } : {}),
    rawCandidates,
    providerHealth,
    ...(discoveryContext ? { discoveryContext } : {}),
    ...(decisionInstantIso ? { decisionInstantIso } : {}),
    ...(resolvedTimeZone ? { timeZone: resolvedTimeZone } : {}),
    semanticGrounding: places.semanticGrounding,
    diagnostics: {
      ...createWhatsOnNowTrace(rawCandidates, '', evaluatedAt),
      ...createAroundMeOpportunityDiagnostics(rawCandidates, evaluatedAt, resolvedTimeZone),
      ...eligibilityDiagnostics,
      resolvedTimeZone,
      locationMode: 'map_viewport',
      searchLocationLabel: 'Map viewport',
      searchTimeZone: resolvedTimeZone,
      searchCenterSource: 'map_viewport',
      semanticGrounding: places.semanticGrounding,
      providerHealth,
      weatherEvidenceAvailable: Boolean(environment),
    },
    providerMessages: [places.message, events.message].filter((message): message is string => Boolean(message)),
  };
};
