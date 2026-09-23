import { classifyExperienceFamily, countExperienceFamilies } from '@/src/features/recommendations/experienceFamily';
import { classifyExperienceType } from '@/src/features/recommendations/experienceQuality';
import {
  candidatesForNextDecisionLane,
  classifySponSaysDecisionLane,
  createRandomizedDecisionLaneOrder,
  getAvailableDecisionLanes,
  type SponSaysDecisionLane,
} from '@/src/features/recommendations/decisionPolicy';
import { classifyOutdoorNatureEvidence } from '@/src/features/recommendations/outdoorNature';
import { getTemporalTimeBand } from '@/src/features/recommendations/temporalSuitability';
import { isTwentyFourHourPlace } from './placeAvailability';
import type { MapIntelligenceProvider } from './mapIntelligence';
import type { EventIntelligenceProvider } from './eventIntelligence';
import type { DiscoveryContext } from './context';
import { createOpenDiscoveryQuestions, isOpenEndedDiscoveryQuery } from './openEndedQuery';
import type { ProviderHealth } from './providerTypes';
import {
  CURRENT_LOCATION_DISCOVERY_PROFILE,
  MAX_NEARBY_RESULTS,
} from './nearbyPlaces';
import { isEventCandidate, type DiscoveryCandidate, type PlaceCandidate } from '@/src/types/place';

export const SURPRISE_SEMANTIC_CANDIDATES = 20;
export const SURPRISE_NEARBY_CANDIDATES = MAX_NEARBY_RESULTS;
export const SURPRISE_EVENT_CANDIDATES = 20;
export const SURPRISE_RAW_UNIVERSE_LIMIT = 60;
export const SURPRISE_ELIGIBLE_UNIVERSE_LIMIT = 25;
export const SURPRISE_DIVERSITY_EXPANSION_CANDIDATES = 20;
export const SURPRISE_DIVERSITY_MINIMUM_ELIGIBLE = 18;
export const SURPRISE_DIVERSITY_MINIMUM_LANES = 6;

export type SurpriseCandidateProvenance =
  | 'semantic_search'
  | 'nearby_support'
  | 'ticketmaster'
  | 'official_web'
  | 'diversity_expansion';

export interface SurpriseDiscoveryOptions {
  radiusMeters: number;
  availabilityMinutes: number;
  nowWindowMinutes: number;
}

export interface SurpriseDiscoveryDiagnostics {
  semanticRawCount: number;
  nearbyRawCount: number;
  eventRawCount: number;
  mergedRawCount: number;
  uniqueAfterDedupeCount: number;
  sourceDistribution: Record<Exclude<SurpriseCandidateProvenance, 'official_web'>, number> & {
    official_web?: number;
  };
  diversityExpansionTriggered: boolean;
  diversityExpansionCandidateCount: number;
}

export interface SurpriseDiscoveryResult {
  candidates: DiscoveryCandidate[];
  provenance: ReadonlyMap<string, readonly SurpriseCandidateProvenance[]>;
  diagnostics: SurpriseDiscoveryDiagnostics;
  providerHealth: ProviderHealth;
  semanticGrounding: 'disabled' | 'unavailable' | 'available';
  message?: string;
}

export interface SurpriseDiscoveryProviders {
  maps: MapIntelligenceProvider;
  events: EventIntelligenceProvider;
}

const partyIntent = (context: DiscoveryContext): string => {
  switch (context.filters?.partySize) {
    case 'solo': return 'good for one person';
    case 'small_group':
    case 'large_group': return 'good for a group';
    case 'two': return 'good for two people';
    default: return '';
  }
};

const durationIntent = (context: DiscoveryContext): string => {
  switch (context.filters?.availability) {
    case '60': return 'that fit within one hour';
    case '120': return 'that fit within two hours';
    case '180': return 'that fit within three hours';
    case '240': return 'for a longer outing';
    default: return '';
  }
};

const ageIntent = (context: DiscoveryContext): string => {
  switch (context.filters?.age) {
    case 'kids': return 'family friendly and suitable for children';
    case 'teens': return 'teen friendly';
    case 'adults': return 'adult friendly';
    default: return '';
  }
};

/** Builds provider-only semantic intent. This string is never presented as user-entered copy. */
export const buildSurpriseProviderIntent = (context: DiscoveryContext): string => {
  const band = getTemporalTimeBand(context.requestedDateTime, context.timeZone) ?? 'DAY';
  const future = context.temporalMode === 'FUTURE';
  const base = band === 'OVERNIGHT'
    ? '24 hour food, late night entertainment and indoor activities'
    : band === 'LATE_NIGHT'
      ? 'late night things to do, entertainment and food'
      : band === 'EVENING'
        ? `${future ? 'evening' : 'tonight'} entertainment, food and experiences`
        : band === 'EARLY_MORNING'
          ? 'early morning activities, interesting places, breakfast and experiences'
          : 'fun things to do, interesting places, activities, culture and food';
  return [base, ageIntent(context), partyIntent(context), durationIntent(context)].filter(Boolean).join(', ').slice(0, 120);
};

/** One optional provider-only query, used only when initial eligible breadth is genuinely constrained. */
export const buildSurpriseDiversityExpansionIntent = (context: DiscoveryContext): string => {
  const band = getTemporalTimeBand(context.requestedDateTime, context.timeZone) ?? 'DAY';
  const base = band === 'OVERNIGHT'
    ? 'unusual late night activities, entertainment and verified 24 hour experiences'
    : band === 'LATE_NIGHT'
      ? 'interesting late night activities, live entertainment and unusual local experiences'
      : 'interesting local experiences, active recreation, entertainment and unusual things to do';
  return [base, ageIntent(context), partyIntent(context), durationIntent(context)].filter(Boolean).join(', ').slice(0, 120);
};

export const getCandidateProviderIdentity = (candidate: DiscoveryCandidate): string =>
  `${candidate.provider}:${candidate.providerId}`;

const union = (left: readonly string[] | undefined, right: readonly string[] | undefined): string[] =>
  [...new Set([...(left ?? []), ...(right ?? [])])];

const mergeGooglePlace = (semantic: PlaceCandidate, nearby: PlaceCandidate): PlaceCandidate => ({
  ...semantic,
  ...nearby,
  id: semantic.id,
  providerId: semantic.providerId,
  name: semantic.name,
  source: semantic.source,
  kind: semantic.kind ?? nearby.kind,
  tags: union(semantic.tags, nearby.tags),
  types: union(semantic.types, nearby.types),
  description: semantic.description ?? nearby.description,
  sourceUrl: semantic.sourceUrl ?? nearby.sourceUrl,
  sourceName: semantic.sourceName ?? nearby.sourceName,
  sourceType: semantic.sourceType ?? nearby.sourceType,
  imageUrl: semantic.imageUrl ?? nearby.imageUrl,
  placePhoto: nearby.placePhoto ?? semantic.placePhoto,
  regularOpeningPeriods: nearby.regularOpeningPeriods ?? semantic.regularOpeningPeriods,
  currentOpeningPeriods: nearby.currentOpeningPeriods ?? semantic.currentOpeningPeriods,
  currentOpeningSpecialDays: nearby.currentOpeningSpecialDays ?? semantic.currentOpeningSpecialDays,
  isOpen: nearby.isOpen ?? semantic.isOpen,
  businessStatus: nearby.businessStatus ?? semantic.businessStatus,
  googleMapsUri: nearby.googleMapsUri ?? semantic.googleMapsUri,
  officialWebsiteUrl: nearby.officialWebsiteUrl ?? semantic.officialWebsiteUrl,
  rating: nearby.rating ?? semantic.rating,
  userRatingCount: nearby.userRatingCount ?? semantic.userRatingCount,
});

export const mergeSurpriseCandidateSources = (
  sources: readonly {
    provenance: SurpriseCandidateProvenance;
    candidates: readonly DiscoveryCandidate[];
  }[],
): {
  candidates: DiscoveryCandidate[];
  provenance: Map<string, SurpriseCandidateProvenance[]>;
} => {
  const candidates = new Map<string, DiscoveryCandidate>();
  const provenance = new Map<string, SurpriseCandidateProvenance[]>();
  sources.forEach((source) => source.candidates.forEach((candidate) => {
    const identity = getCandidateProviderIdentity(candidate);
    const existing = candidates.get(identity);
    if (existing && existing.provider === 'google_places' && candidate.provider === 'google_places' &&
      !isEventCandidate(existing) && !isEventCandidate(candidate)) {
      candidates.set(identity, mergeGooglePlace(existing, candidate));
    } else if (!existing) {
      candidates.set(identity, candidate);
    }
    provenance.set(identity, union(provenance.get(identity), [source.provenance]) as SurpriseCandidateProvenance[]);
  }));
  return { candidates: [...candidates.values()], provenance };
};

const interleaveSourceBuckets = (
  buckets: readonly (readonly DiscoveryCandidate[])[],
): DiscoveryCandidate[] => {
  const result: DiscoveryCandidate[] = [];
  const maximumBucket = Math.max(0, ...buckets.map((bucket) => bucket.length));
  for (let index = 0; index < maximumBucket; index += 1) {
    buckets.forEach((bucket) => {
      const candidate = bucket[index];
      if (candidate) result.push(candidate);
    });
  }
  return result;
};

/** Reserve the current-location map supply before adding semantic extras. */
export const limitSurpriseRawUniverse = (
  candidates: readonly DiscoveryCandidate[],
  provenance: ReadonlyMap<string, readonly SurpriseCandidateProvenance[]>,
  limit = SURPRISE_RAW_UNIVERSE_LIMIT,
): DiscoveryCandidate[] => {
  const semantic: DiscoveryCandidate[] = [];
  const nearby: DiscoveryCandidate[] = [];
  const events: DiscoveryCandidate[] = [];
  const officialWeb: DiscoveryCandidate[] = [];
  const expansion: DiscoveryCandidate[] = [];
  candidates.forEach((candidate) => {
    const sources = provenance.get(getCandidateProviderIdentity(candidate)) ?? [];
    if (sources.includes('official_web')) officialWeb.push(candidate);
    else if (sources.includes('ticketmaster')) events.push(candidate);
    else if (sources.includes('nearby_support')) nearby.push(candidate);
    else if (sources.includes('diversity_expansion')) expansion.push(candidate);
    else semantic.push(candidate);
  });
  return [
    ...interleaveSourceBuckets([nearby, events, officialWeb]),
    ...interleaveSourceBuckets([semantic, expansion]),
  ].slice(0, limit);
};

/** Applied only after hard eligibility, before controlled stochastic selection. */
export const balanceSurpriseCandidateUniverse = (
  candidates: readonly DiscoveryCandidate[],
  limit = SURPRISE_ELIGIBLE_UNIVERSE_LIMIT,
): DiscoveryCandidate[] => {
  const families = new Map<string, DiscoveryCandidate[]>();
  candidates.forEach((candidate) => {
    const family = classifyExperienceFamily(candidate);
    families.set(family, [...(families.get(family) ?? []), candidate]);
  });
  const result: DiscoveryCandidate[] = [];
  let index = 0;
  while (result.length < limit) {
    let added = false;
    families.forEach((familyCandidates) => {
      const candidate = familyCandidates[index];
      if (candidate && result.length < limit) {
        result.push(candidate);
        added = true;
      }
    });
    if (!added) break;
    index += 1;
  }
  return result;
};

const aggregateProviderHealth = (health: readonly ProviderHealth[]): ProviderHealth => {
  if (health.every((status) => status === 'HEALTHY')) return 'HEALTHY';
  if (health.every((status) => status === 'UNAVAILABLE' || status === 'MISCONFIGURED')) return 'UNAVAILABLE';
  return 'DEGRADED';
};

const createEmptySourceDistribution = (): SurpriseDiscoveryDiagnostics['sourceDistribution'] => ({
  semantic_search: 0,
  nearby_support: 0,
  ticketmaster: 0,
  diversity_expansion: 0,
});

export const appendSurpriseCandidates = (
  result: SurpriseDiscoveryResult,
  candidates: readonly DiscoveryCandidate[],
  provenance: SurpriseCandidateProvenance,
): SurpriseDiscoveryResult => {
  if (candidates.length === 0) return result;
  const merged = mergeSurpriseCandidateSources([
    { provenance: 'semantic_search', candidates: result.candidates },
    { provenance, candidates },
  ]);
  const mergedProvenance = new Map(result.provenance);
  candidates.forEach((candidate) => {
    const identity = getCandidateProviderIdentity(candidate);
    mergedProvenance.set(identity, union(mergedProvenance.get(identity), [provenance]) as SurpriseCandidateProvenance[]);
  });
  return {
    ...result,
    candidates: limitSurpriseRawUniverse(merged.candidates, mergedProvenance),
    provenance: mergedProvenance,
    diagnostics: {
      ...result.diagnostics,
      mergedRawCount: result.diagnostics.mergedRawCount + candidates.length,
      uniqueAfterDedupeCount: merged.candidates.length,
      sourceDistribution: countSourceDistribution(mergedProvenance),
    },
  };
};

const countSourceDistribution = (
  provenance: ReadonlyMap<string, readonly SurpriseCandidateProvenance[]>,
): SurpriseDiscoveryDiagnostics['sourceDistribution'] => {
  const distribution = createEmptySourceDistribution();
  provenance.forEach((entries) => entries.forEach((entry) => {
    if (entry === 'official_web') distribution.official_web = (distribution.official_web ?? 0) + 1;
    else distribution[entry] += 1;
  }));
  return distribution;
};

export const discoverSurpriseCandidates = async (
  context: DiscoveryContext,
  options: SurpriseDiscoveryOptions,
  providers: SurpriseDiscoveryProviders,
): Promise<SurpriseDiscoveryResult> => {
  if (!((context.searchMode === 'EMPTY_SURPRISE' && !context.query.trim()) ||
    (context.searchMode === 'TYPED_INTENT' && isOpenEndedDiscoveryQuery(context.query)))) {
    throw new Error('Surprise discovery requires an empty or open-ended context.');
  }
  // Preserve the entered question on the caller's context; broad providers receive
  // a blank provider-only context so they never text-search the generic sentence.
  const broadContext: DiscoveryContext = { ...context, query: '', searchMode: 'EMPTY_SURPRISE' };
  const questions = createOpenDiscoveryQuestions(context);
  const semanticContext: DiscoveryContext = {
    ...broadContext,
    query: `${questions.activities.replace(/\?$/, '')}, ${buildSurpriseProviderIntent(broadContext)}`.slice(0, 120),
    searchMode: 'TYPED_INTENT',
  };
  const eventContext: DiscoveryContext = {
    ...broadContext,
    query: questions.events,
    searchMode: 'TYPED_INTENT',
  };
  const common = {
    radiusMeters: options.radiusMeters,
    availabilityMinutes: options.availabilityMinutes,
    nowWindowMinutes: options.nowWindowMinutes,
  };
  const [semantic, nearby, events] = await Promise.all([
    providers.maps.discoverStructured(semanticContext, {
      ...common,
      strategy: 'text_search',
      maxCandidates: SURPRISE_SEMANTIC_CANDIDATES,
    }),
    providers.maps.discoverStructured(broadContext, {
      ...common,
      strategy: 'broad_nearby',
      nearbyProfile: CURRENT_LOCATION_DISCOVERY_PROFILE,
      maxCandidates: SURPRISE_NEARBY_CANDIDATES,
    }),
    providers.events.discover(eventContext, {
      ...common,
      maxCandidates: SURPRISE_EVENT_CANDIDATES,
    }),
  ]);
  const merged = mergeSurpriseCandidateSources([
    { provenance: 'semantic_search', candidates: semantic.candidates },
    { provenance: 'nearby_support', candidates: nearby.candidates },
    { provenance: 'ticketmaster', candidates: events.candidates },
  ]);
  const candidates = limitSurpriseRawUniverse(merged.candidates, merged.provenance);
  const sourceDistribution = countSourceDistribution(merged.provenance);
  const health = aggregateProviderHealth([semantic.health, nearby.health, events.health]);
  return {
    candidates,
    provenance: merged.provenance,
    diagnostics: {
      semanticRawCount: semantic.candidates.length,
      nearbyRawCount: nearby.candidates.length,
      eventRawCount: events.candidates.length,
      mergedRawCount: semantic.candidates.length + nearby.candidates.length + events.candidates.length,
      uniqueAfterDedupeCount: merged.candidates.length,
      sourceDistribution,
      diversityExpansionTriggered: false,
      diversityExpansionCandidateCount: 0,
    },
    providerHealth: health,
    semanticGrounding: semantic.semanticGrounding,
    message: semantic.message ?? nearby.message ?? events.message,
  };
};

export const shouldExpandSurpriseDiscovery = (
  eligibleCandidates: readonly DiscoveryCandidate[],
): boolean => eligibleCandidates.length < SURPRISE_DIVERSITY_MINIMUM_ELIGIBLE ||
  getAvailableDecisionLanes(eligibleCandidates).length < SURPRISE_DIVERSITY_MINIMUM_LANES;

/** Adds at most one semantic provider operation and never runs for replacements. */
export const expandSurpriseCandidateDiscovery = async (
  context: DiscoveryContext,
  options: SurpriseDiscoveryOptions,
  providers: SurpriseDiscoveryProviders,
  initial: SurpriseDiscoveryResult,
): Promise<SurpriseDiscoveryResult> => {
  const expansionContext: DiscoveryContext = {
    ...context,
    query: buildSurpriseDiversityExpansionIntent(context),
    searchMode: 'TYPED_INTENT',
  };
  const expansion = await providers.maps.discoverStructured(expansionContext, {
    radiusMeters: options.radiusMeters,
    availabilityMinutes: options.availabilityMinutes,
    nowWindowMinutes: options.nowWindowMinutes,
    strategy: 'text_search',
    maxCandidates: SURPRISE_DIVERSITY_EXPANSION_CANDIDATES,
  });
  const provenanceSources = (['semantic_search', 'nearby_support', 'ticketmaster'] as const)
    .map((provenance) => ({
      provenance,
      candidates: initial.candidates.filter((candidate) =>
        initial.provenance.get(getCandidateProviderIdentity(candidate))?.includes(provenance)),
    }));
  const merged = mergeSurpriseCandidateSources([
    ...provenanceSources,
    { provenance: 'diversity_expansion', candidates: expansion.candidates },
  ]);
  const candidates = limitSurpriseRawUniverse(merged.candidates, merged.provenance);
  return {
    candidates,
    provenance: merged.provenance,
    diagnostics: {
      ...initial.diagnostics,
      mergedRawCount: initial.diagnostics.mergedRawCount + expansion.candidates.length,
      uniqueAfterDedupeCount: merged.candidates.length,
      sourceDistribution: countSourceDistribution(merged.provenance),
      diversityExpansionTriggered: true,
      diversityExpansionCandidateCount: expansion.candidates.length,
    },
    providerHealth: aggregateProviderHealth([initial.providerHealth, expansion.health]),
    semanticGrounding: expansion.semanticGrounding === 'available'
      ? 'available'
      : initial.semanticGrounding,
    message: initial.message ?? expansion.message,
  };
};

export interface SurpriseCandidateSession {
  readonly sessionId: string;
  readonly discoveryContextKey: string;
  readonly generatedAt: string;
  readonly candidates: readonly DiscoveryCandidate[];
  readonly shownProviderIds: ReadonlySet<string>;
  readonly sourceDiagnostics: SurpriseDiscoveryDiagnostics;
  readonly availableDecisionLanes: readonly SponSaysDecisionLane[];
  readonly plannedLaneOrder: readonly SponSaysDecisionLane[];
  readonly shownLaneSequence: readonly SponSaysDecisionLane[];
  readonly exactRecentVenueExclusionCount: number;
  readonly finalOutdoorInvariantRejectCount: number;
}

export const createSurpriseCandidateSession = (
  discoveryContextKey: string,
  result: SurpriseDiscoveryResult,
  generatedAt = new Date(),
  sessionId = `${generatedAt.getTime()}-${Math.random().toString(36).slice(2, 10)}`,
  random: () => number = Math.random,
  exactRecentVenueExclusionCount = 0,
): SurpriseCandidateSession => {
  const candidates = [...result.candidates];
  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.min(index, Math.max(0, Math.floor(random() * (index + 1))));
    [candidates[index], candidates[swapIndex]] = [candidates[swapIndex]!, candidates[index]!];
  }
  return {
    sessionId,
    discoveryContextKey,
    generatedAt: generatedAt.toISOString(),
    candidates: Object.freeze(candidates),
    shownProviderIds: new Set(),
    sourceDiagnostics: result.diagnostics,
    availableDecisionLanes: getAvailableDecisionLanes(candidates),
    plannedLaneOrder: createRandomizedDecisionLaneOrder(candidates, random),
    shownLaneSequence: [],
    exactRecentVenueExclusionCount,
    finalOutdoorInvariantRejectCount: 0,
  };
};

export const prepareSurpriseSessionCoverage = (
  session: SurpriseCandidateSession,
  eligibleCandidates: readonly DiscoveryCandidate[],
  random: () => number = Math.random,
): SurpriseCandidateSession => session.shownLaneSequence.length > 0
  ? session
  : {
      ...session,
      availableDecisionLanes: getAvailableDecisionLanes(eligibleCandidates),
      plannedLaneOrder: createRandomizedDecisionLaneOrder(eligibleCandidates, random),
    };

export const getNextSurpriseLaneCandidates = (
  session: SurpriseCandidateSession,
  candidates: readonly DiscoveryCandidate[],
): DiscoveryCandidate[] => candidatesForNextDecisionLane(
  candidates,
  session.plannedLaneOrder,
  session.shownLaneSequence,
);

export interface SurpriseRecommendationPool {
  readonly session: SurpriseCandidateSession;
  readonly candidates: DiscoveryCandidate[];
  readonly decisionLane?: SponSaysDecisionLane;
  readonly skippedDecisionLanes: readonly SponSaysDecisionLane[];
  readonly coverageComplete: boolean;
}

/**
 * Builds the exact candidate pool consumed by Do. Lane coverage is resolved
 * against the complete hard-eligible, unseen universe before the generic
 * family cap is allowed to run.
 */
export const buildSurpriseRecommendationPool = (
  session: SurpriseCandidateSession,
  eligibleCandidates: readonly DiscoveryCandidate[],
  random: () => number = Math.random,
): SurpriseRecommendationPool => {
  let preparedSession = prepareSurpriseSessionCoverage(session, eligibleCandidates, random);
  const skippedDecisionLanes: SponSaysDecisionLane[] = [];

  while (true) {
    const decisionLane = preparedSession.plannedLaneOrder.find(
      (lane) => !preparedSession.shownLaneSequence.includes(lane),
    );
    if (!decisionLane) {
      return {
        session: preparedSession,
        candidates: balanceSurpriseCandidateUniverse(eligibleCandidates),
        skippedDecisionLanes,
        coverageComplete: true,
      };
    }

    const laneCandidates = getNextSurpriseLaneCandidates(preparedSession, eligibleCandidates);
    if (laneCandidates.length > 0) {
      return {
        session: preparedSession,
        candidates: laneCandidates,
        decisionLane,
        skippedDecisionLanes,
        coverageComplete: false,
      };
    }

    skippedDecisionLanes.push(decisionLane);
    preparedSession = {
      ...preparedSession,
      availableDecisionLanes: preparedSession.availableDecisionLanes.filter(
        (lane) => lane !== decisionLane,
      ),
      plannedLaneOrder: preparedSession.plannedLaneOrder.filter(
        (lane) => lane !== decisionLane,
      ),
    };
  }
};

export const markSurpriseCandidateShown = (
  session: SurpriseCandidateSession,
  candidate: DiscoveryCandidate,
): SurpriseCandidateSession => ({
  ...session,
  shownProviderIds: new Set([...session.shownProviderIds, getCandidateProviderIdentity(candidate)]),
  shownLaneSequence: [...session.shownLaneSequence, classifySponSaysDecisionLane(candidate)],
});

export const applyFinalEmptySurpriseOutdoorInvariant = (
  candidates: readonly DiscoveryCandidate[],
  context: DiscoveryContext,
): { candidates: DiscoveryCandidate[]; rejectedCount: number } => {
  if ((context.query.trim() && !isOpenEndedDiscoveryQuery(context.query)) ||
    getTemporalTimeBand(context.requestedDateTime, context.timeZone) !== 'OVERNIGHT') {
    return { candidates: [...candidates], rejectedCount: 0 };
  }
  const allowed: DiscoveryCandidate[] = [];
  let rejectedCount = 0;
  candidates.forEach((candidate) => {
    const outdoor = classifyOutdoorNatureEvidence(candidate);
    if (!outdoor.isOutdoorNature) {
      allowed.push(candidate);
      return;
    }
    rejectedCount += 1;
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.info(`[SponSays outdoor classification] ${JSON.stringify({
        provider: candidate.provider,
        providerId: candidate.providerId,
        primaryType: candidate.primaryType,
        primaryTypeDisplayName: candidate.primaryTypeDisplayName,
        providerTypeLabel: candidate.providerTypeLabel,
        types: candidate.types,
        normalizedVerifiedTypes: outdoor.normalizedVerifiedTypes,
        experienceType: classifyExperienceType(candidate),
        experienceFamily: classifyExperienceFamily(candidate),
        decisionLane: classifySponSaysDecisionLane(candidate),
        requestedLocalTimeBand: 'OVERNIGHT',
        evidence: outdoor.evidence,
      })}`);
    }
  });
  return { candidates: allowed, rejectedCount };
};

export const recordFinalOutdoorInvariantRejects = (
  session: SurpriseCandidateSession,
  rejectedCount: number,
): SurpriseCandidateSession => rejectedCount > 0
  ? { ...session, finalOutdoorInvariantRejectCount: session.finalOutdoorInvariantRejectCount + rejectedCount }
  : session;

export const createSurpriseDiscoveryTrace = (
  session: SurpriseCandidateSession,
  eligibleCandidates: readonly DiscoveryCandidate[],
  context: DiscoveryContext,
  balancedPoolCount = eligibleCandidates.length,
): Record<string, unknown> => {
  const typeDistribution: Record<string, number> = {};
  eligibleCandidates.forEach((candidate) => {
    const type = candidate.primaryType ?? candidate.kind ?? 'unknown';
    typeDistribution[type] = (typeDistribution[type] ?? 0) + 1;
  });
  return {
    ...session.sourceDiagnostics,
    eligibleCount: eligibleCandidates.length,
    balancedPoolCount,
    familyDistribution: countExperienceFamilies(eligibleCandidates),
    typeDistribution,
    eligible24HourCount: eligibleCandidates.filter((candidate) =>
      !isEventCandidate(candidate) && isTwentyFourHourPlace(candidate, context.requestedDateTime, context.timeZone)).length,
    shownCount: session.shownProviderIds.size,
    remainingCount: Math.max(0, eligibleCandidates.length - session.shownProviderIds.size),
    availableDecisionLanes: session.availableDecisionLanes,
    plannedLaneOrder: session.plannedLaneOrder,
    shownLaneSequence: session.shownLaneSequence,
    exactRecentVenueExclusionCount: session.exactRecentVenueExclusionCount,
    unseenCandidateCount: Math.max(0, eligibleCandidates.length - session.shownProviderIds.size),
    diversityExpansionTriggered: session.sourceDiagnostics.diversityExpansionTriggered,
    diversityExpansionCandidateCount: session.sourceDiagnostics.diversityExpansionCandidateCount,
    finalOutdoorInvariantRejectCount: session.finalOutdoorInvariantRejectCount,
  };
};
