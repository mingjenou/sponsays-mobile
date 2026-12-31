import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import type { User } from '@supabase/supabase-js';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/buttons/PrimaryButton';
import { CandidateSourceSummary } from '@/src/components/cards/CandidateSourceSummary';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { BrandMark } from '@/src/components/typography/BrandMark';
import { MAX_REPLACEMENTS_PER_SESSION } from '@/src/constants/recommendations';
import { DiscoveryFilterModal } from '@/src/features/discovery/DiscoveryFilterModal';
import { createAuthDiscoveryReset } from '@/src/features/discovery/authDiscoveryState';
import {
  formatDiscoveryFilterSummary,
  mapDiscoveryFiltersToConstraints,
  mapDiscoveryContextToSessionFields,
} from '@/src/features/discovery/intent';
import { createDefaultDiscoveryFilters } from '@/src/features/discovery/options';
import { readMapHomeDecision, type MapHomeDecisionDraft } from '@/src/features/discovery/mapHomeDecisionDraft';
import {
  EVENT_CANDIDATES,
  TYPED_PLACE_CANDIDATES,
} from '@/src/features/discovery/candidateLimits';
import type { DiscoveryFilters } from '@/src/features/discovery/types';
import {
  createDoDiscoveryContext,
  rebaseDoDiscoveryContext,
  type DiscoveryContext,
} from '@/src/features/discovery/context';
import { googleMapsIntelligenceProvider } from '@/src/features/discovery/mapIntelligence';
import { ticketmasterEventIntelligenceProvider } from '@/src/features/discovery/eventIntelligence';
import {
  getDiscoverySourceStrategy,
  getPlaceDiscoveryStrategy,
} from '@/src/features/discovery/sourceStrategy';
import { resolveLocationTimeZone } from '@/src/features/discovery/destinationService';
import { resolveCurrentLocationTimeZone } from '@/src/features/discovery/timeZoneResolution';
import {
  getIdleDiscoveryLocationLabel,
  resolveDiscoverySearchContext,
} from '@/src/features/discovery/destination';
import { dedupeDiscoveryCandidates } from '@/src/features/discovery/deduplication';
import {
  findActivityCandidate,
  retainActivityCandidates,
  type ActivityCandidate,
} from '@/src/features/discovery/activityCandidate';
import {
  captureFinalistIdentitySnapshot,
  createEnvironmentalFinalRecommendationValidator,
} from '@/src/features/discovery/finalValidation';
import { multiSourceDiscoveryPipeline } from '@/src/features/discovery/multiSourcePipeline';
import { entityResolution } from '@/src/features/discovery/entityResolution';
import {
  appendSurpriseCandidates,
  applyFinalEmptySurpriseOutdoorInvariant,
  buildSurpriseRecommendationPool,
  createSurpriseCandidateSession,
  createSurpriseDiscoveryTrace,
  discoverSurpriseCandidates,
  expandSurpriseCandidateDiscovery,
  getCandidateProviderIdentity,
  markSurpriseCandidateShown,
  recordFinalOutdoorInvariantRejects,
  shouldExpandSurpriseDiscovery,
  type SurpriseCandidateSession,
  type SurpriseDiscoveryOptions,
  type SurpriseDiscoveryResult,
} from '@/src/features/discovery/surpriseDiscovery';
import {
  acquireClassifiedWebEvidence,
  isAiWebPilotSearch,
  NO_VERIFIED_WEB_PILOT_RESULT,
} from '@/src/features/discovery/searchIntelligence/approvedWebEvidenceAcquisition';
import { supabaseEnvironmentalContextProvider } from '@/src/features/discovery/supabaseEnvironmentalContextProvider';
import type { EnvironmentalContext } from '@/src/features/discovery/environmentalContext';
import { createDiscoveryEligibilityDiagnostics } from '@/src/features/discovery/eligibilityDiagnostics';
import { getDiscoveryLocation } from '@/src/features/discovery/locationService';
import { buildDiscoveryContextCacheKey } from '@/src/features/discovery/cacheKey';
import { resolveZonedDateTime } from '@/src/features/discovery/zonedWhen';
import {
  createWhatsOnNowTrace,
  DEFAULT_WHATS_ON_NOW_CONTROLS,
  getDiscoveryAnalyticsDimensions,
  getEffectiveAvailabilityMinutes,
  materializeDiscoveryTime,
} from '@/src/features/discovery/whatsOnNow';
import { useAuth } from '@/src/features/auth/useAuth';
import {
  CURRENT_RECOMMENDATION_BEHAVIOUR,
  getEmptySurpriseDiagnostics,
  makeRecommendation,
  type RecommendationResult,
} from '@/src/features/recommendations/engine';
import { createRecommendationContext } from '@/src/features/recommendations/recommendationContext';
import { createDecisionRequestLifecycle } from '@/src/features/recommendations/decisionRequestLifecycle';
import { getDoProviderSearchRadiusMeters } from '@/src/features/recommendations/distanceStrategy';
import { createEligibilityContextFromRecommendation } from '@/src/features/recommendations/engine/filters';
import {
  isEligibilityEvidenceStale,
} from '@/src/features/recommendations/eligibility';
import { buildResultControlledPool } from '@/src/features/recommendations/resultControls';
import {
  RecommendationModerationActions,
  type ModerationActionResult,
} from '@/src/features/recommendations/RecommendationModerationActions';
import {
  createRecommendationReport,
  type RecommendationReportReason,
} from '@/src/features/recommendations/reportService';
import {
  createRecommendationHistoryEntry,
  type RecommendationHistoryEntry,
} from '@/src/features/recommendations/recommendationHistory';
import {
  selectOccasionalRevisitIdentity,
  type CompletedExperienceHistoryEntry,
} from '@/src/features/recommendations/completedExperiencePolicy';
import {
  buildRecentDiversityContextKey,
  excludeRecentSurpriseVenues,
  getRecentContextDiversityHistory,
  getRecentSurpriseVenueIdentities,
  rememberRecentContextRecommendation,
  rememberRecentSurpriseVenueIdentity,
} from '@/src/features/recommendations/recentContextDiversity';
import {
  createRecommendationSession,
  markRecommendationAccepted,
  markRecommendationRejected,
  persistShownRecommendation,
} from '@/src/features/recommendations/persistenceService';
import { createRecommendationPersistenceCoordinator } from '@/src/features/recommendations/persistenceLifecycle';
import {
  trackRecommendationPersistence,
  waitForRecommendationPersistence,
} from '@/src/features/recommendations/persistenceReadiness';
import {
  addPersonalBlockToSuppressionSnapshot,
  blockCandidateForCurrentUser,
  loadCandidateSuppressionSnapshot,
  type CandidateSuppressionSnapshot,
} from '@/src/features/recommendations/suppressionService';
import { cacheRecommendation } from '@/src/features/recommendations/recommendationCache';
import { buildPlannedExperience } from '@/src/features/planned/plannedLifecycle';
import { cachePlannedExperience } from '@/src/features/planned/plannedCache';
import { createMyPlannedExperience } from '@/src/features/planned/plannedService';
import { getMyCompletedExperienceHistory } from '@/src/features/memories/completedExperienceService';
import { createPersistenceId, logDataError } from '@/src/services/supabase/service';
import { colors, controlHeights, radius, shadows, spacing, typography } from '@/src/theme';
import type { DiscoveryCandidate } from '@/src/types/place';

type DecisionStatus = 'idle' | 'deciding' | 'result' | 'limit' | 'empty' | 'provider-error';

export default function DoScreen() {
  const { user, screenScope } = useAuth();
  const { mapDecisionId: rawMapDecisionId } = useLocalSearchParams<{ mapDecisionId?: string | string[] }>();
  const mapDecisionId = Array.isArray(rawMapDecisionId) ? rawMapDecisionId[0] : rawMapDecisionId;
  const initialDecision = useMemo(
    () => user?.id && mapDecisionId ? readMapHomeDecision(mapDecisionId) : undefined,
    [mapDecisionId, user?.id],
  );

  return (
    <DoContent
      key={`${screenScope}:${mapDecisionId ?? 'manual'}`}
      initialDecision={initialDecision}
      user={user}
    />
  );
}

function DoContent({
  initialDecision,
  user,
}: {
  initialDecision?: MapHomeDecisionDraft;
  user: User | null;
}) {
  const authIdentity = user?.id ?? null;
  const { ensureGuest } = useAuth();
  const focused = useIsFocused();
  const [waitingForGuest, setWaitingForGuest] = useState(false);
  const [query, setQuery] = useState(() => initialDecision?.query ?? '');
  const [filters, setFilters] = useState<DiscoveryFilters>(() => initialDecision?.filters ?? createDefaultDiscoveryFilters());
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [status, setStatus] = useState<DecisionStatus>(() => initialDecision ? 'deciding' : 'idle');
  const [recommendation, setRecommendation] = useState<RecommendationResult>();
  const [rejectedIds, setRejectedIds] = useState<string[]>([]);
  const [replacementCount, setReplacementCount] = useState(0);
  const [locationLabel, setLocationLabel] = useState(() =>
    getIdleDiscoveryLocationLabel(filters.location, Boolean(authIdentity)));
  const [providerMessage, setProviderMessage] = useState<string>();
  const providerHealth = useRef<'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE'>('HEALTHY');
  const lastDiscoveryTrace = useRef<Record<string, unknown> | undefined>(undefined);
  const decisionLifecycle = useRef(createDecisionRequestLifecycle());
  const candidatePool = useRef<DiscoveryCandidate[] | null>(null);
  const canonicalCandidatePool = useRef<readonly ActivityCandidate[] | null>(null);
  const environmentalContext = useRef<EnvironmentalContext | undefined>(undefined);
  const candidatePoolKey = useRef<string | null>(null);
  const candidatePoolObservedAt = useRef<string | null>(null);
  const suppressionSnapshot = useRef<CandidateSuppressionSnapshot | null>(null);
  const surpriseSession = useRef<SurpriseCandidateSession | null>(null);
  const discoveryContext = useRef<DiscoveryContext | null>(null);
  const persistenceSession = useRef<{ id: string; writable: boolean } | null>(null);
  const currentRecommendationId = useRef<string | null>(null);
  const recommendationHistory = useRef<RecommendationHistoryEntry[]>([]);
  const completedExperienceSnapshot = useRef<{
    userId: string;
    entries: readonly CompletedExperienceHistoryEntry[];
    loadedAt: number;
  } | null>(null);
  const recentContextSnapshot = useRef<{
    key: string;
    entries: RecommendationHistoryEntry[];
    exactProviderIdentities: string[];
  } | null>(null);
  const authGeneration = useRef(0);
  const activeAuthIdentity = useRef<string | null>(authIdentity);
  const persistenceCoordinator = useRef<ReturnType<typeof createRecommendationPersistenceCoordinator> | null>(null);

  useEffect(() => {
    const reset = createAuthDiscoveryReset(authIdentity);
    authGeneration.current += 1;
    activeAuthIdentity.current = authIdentity;
    decisionLifecycle.current.invalidate();
    candidatePool.current = reset.candidatePool;
    canonicalCandidatePool.current = null;
    environmentalContext.current = undefined;
    candidatePoolKey.current = reset.candidatePoolKey;
    candidatePoolObservedAt.current = null;
    suppressionSnapshot.current = null;
    surpriseSession.current = null;
    discoveryContext.current = reset.discoveryLocation;
    persistenceSession.current = reset.persistenceSession;
    currentRecommendationId.current = reset.currentRecommendationId;
    recommendationHistory.current = [];
    completedExperienceSnapshot.current = null;
    recentContextSnapshot.current = null;
  }, [authIdentity]);

  useEffect(
    () => {
      const lifecycle = decisionLifecycle.current;
      persistenceCoordinator.current = createRecommendationPersistenceCoordinator({
        getActiveUserId: () => activeAuthIdentity.current,
        onError: (error) => logDataError('persistence-operation', error),
      });
      return () => {
        activeAuthIdentity.current = null;
        lifecycle.invalidate();
        persistenceCoordinator.current = null;
      };
    },
    [],
  );

  const invalidateDiscoverySession = (locationSelection = filters.location) => {
    decisionLifecycle.current.invalidate();
    candidatePool.current = null;
    canonicalCandidatePool.current = null;
    environmentalContext.current = undefined;
    candidatePoolKey.current = null;
    candidatePoolObservedAt.current = null;
    suppressionSnapshot.current = null;
    surpriseSession.current = null;
    discoveryContext.current = null;
    persistenceSession.current = null;
    currentRecommendationId.current = null;
    recommendationHistory.current = [];
    recentContextSnapshot.current = null;
    setRejectedIds([]);
    setReplacementCount(0);
    setProviderMessage(undefined);
    providerHealth.current = 'HEALTHY';
    setRecommendation(undefined);
    setStatus('idle');
    setLocationLabel(getIdleDiscoveryLocationLabel(locationSelection, Boolean(user)));
  };

  const decide = async (rejections = rejectedIds, rankPosition = replacementCount + 1) => {
    const requestId = decisionLifecycle.current.begin();
    const decisionAuthIdentity = authIdentity;
    const useAiWebPilot = isAiWebPilotSearch(query);
    if (!decisionAuthIdentity) {
      setStatus('deciding');
      setWaitingForGuest(true);
      const result = await ensureGuest();
      if (decisionLifecycle.current.isCurrent(requestId) && result.error) {
        setWaitingForGuest(false);
        setProviderMessage(result.error.message);
        setStatus('provider-error');
      }
      return;
    }
    const decisionGeneration = authGeneration.current;
    const authChanged = () =>
      authGeneration.current !== decisionGeneration ||
      activeAuthIdentity.current !== decisionAuthIdentity ||
      !decisionLifecycle.current.isCurrent(requestId);
    const discoveryNow = new Date();
    const discoveryObservedAt = discoveryNow.toISOString();
    const existingCompletedSnapshot = completedExperienceSnapshot.current;
    const completedHistoryPromise = !existingCompletedSnapshot ||
      existingCompletedSnapshot.userId !== decisionAuthIdentity ||
      discoveryNow.getTime() - existingCompletedSnapshot.loadedAt >= 60_000
      ? getMyCompletedExperienceHistory()
      : Promise.resolve(undefined);
    const retainCanonicalPool = (
      nextCandidates: readonly DiscoveryCandidate[],
      supplied: readonly ActivityCandidate[] = [],
    ) => {
      const retained = retainActivityCandidates(
        canonicalCandidatePool.current ?? [],
        nextCandidates,
        discoveryObservedAt,
      );
      const suppliedByIdentity = new Map(supplied.flatMap((candidate) => {
        const recommendation = candidate.recommendationCandidate;
        return recommendation
          ? [[`${recommendation.provider}:${recommendation.providerId}`, candidate] as const]
          : [];
      }));
      canonicalCandidatePool.current = retained.map((candidate) => {
        const recommendation = candidate.recommendationCandidate;
        return recommendation
          ? suppliedByIdentity.get(`${recommendation.provider}:${recommendation.providerId}`) ?? candidate
          : candidate;
      });
    };
    const canonicalizeSupply = (
      nextCandidates: readonly DiscoveryCandidate[],
      supplied: readonly ActivityCandidate[],
    ): { candidates: DiscoveryCandidate[]; canonical: readonly ActivityCandidate[] } => {
      const suppliedByIdentity = new Map(supplied.flatMap((candidate) => {
        const recommendation = candidate.recommendationCandidate;
        return recommendation
          ? [[`${recommendation.provider}:${recommendation.providerId}`, candidate] as const]
          : [];
      }));
      const normalized = retainActivityCandidates([], nextCandidates, discoveryObservedAt)
        .map((candidate) => {
          const recommendation = candidate.recommendationCandidate;
          return recommendation
            ? suppliedByIdentity.get(`${recommendation.provider}:${recommendation.providerId}`) ?? candidate
            : candidate;
        });
      const canonical = entityResolution.resolve(normalized);
      return {
        canonical,
        candidates: canonical.flatMap((candidate) =>
          candidate.recommendationCandidate ? [candidate.recommendationCandidate] : []),
      };
    };
    if (candidatePool.current && isEligibilityEvidenceStale(candidatePoolObservedAt.current, discoveryNow)) {
      candidatePool.current = null;
      canonicalCandidatePool.current = null;
      environmentalContext.current = undefined;
      candidatePoolKey.current = null;
      candidatePoolObservedAt.current = null;
      suppressionSnapshot.current = null;
      surpriseSession.current = null;
      discoveryContext.current = null;
      setProviderMessage(undefined);
    }
    let activeFilters = candidatePool.current
      ? filters
      : materializeDiscoveryTime(filters, discoveryNow);
    const searchRadiusKm = getDoProviderSearchRadiusMeters(query, activeFilters.timeMode) / 1_000;
    const expectedContext = discoveryContext.current
      ? rebaseDoDiscoveryContext(discoveryContext.current, query, activeFilters)
      : undefined;
    const expectedCacheKey = expectedContext
      ? buildDiscoveryContextCacheKey({
          authIdentity: decisionAuthIdentity,
          context: expectedContext,
          radiusKm: searchRadiusKm,
        })
      : null;
    let effectiveRejections = rejections;
    let effectiveRankPosition = rankPosition;
    if (candidatePool.current && candidatePoolKey.current !== expectedCacheKey) {
      candidatePool.current = null;
      canonicalCandidatePool.current = null;
      environmentalContext.current = undefined;
      candidatePoolKey.current = null;
      candidatePoolObservedAt.current = null;
      suppressionSnapshot.current = null;
      surpriseSession.current = null;
      discoveryContext.current = null;
      persistenceSession.current = null;
      currentRecommendationId.current = null;
      recommendationHistory.current = [];
      recentContextSnapshot.current = null;
      effectiveRejections = [];
      effectiveRankPosition = 1;
      setRejectedIds([]);
      setReplacementCount(0);
      activeFilters = materializeDiscoveryTime(filters, discoveryNow);
    }
    if (activeFilters !== filters) setFilters(activeFilters);
    let activeDiscoveryContext = discoveryContext.current;
    let semanticGrounding = googleMapsIntelligenceProvider.semantic.status;
    let placeProviderHealth: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE' | 'MISCONFIGURED' = providerHealth.current;
    const recordDiscoveryTrace = (
      rawCandidates: readonly DiscoveryCandidate[],
      eligibleCount: number,
      health: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE',
    ) => {
      const analytics = getDiscoveryAnalyticsDimensions(activeFilters.timeMode, query);
      const locationTrace = {
        locationMode: activeDiscoveryContext?.locationMode ?? activeFilters.location.mode,
        searchLocationLabel: activeDiscoveryContext?.locationLabel ?? activeFilters.location.label,
        searchTimeZone: activeDiscoveryContext?.timeZone ?? activeFilters.location.timeZone,
        searchCenterSource: activeDiscoveryContext?.searchCenter.source ?? activeFilters.location.mode,
        semanticGrounding,
      };
      const trace: Record<string, unknown> = activeFilters.timeMode === 'NOW'
        ? {
            ...createWhatsOnNowTrace(rawCandidates, query, discoveryNow),
            ...locationTrace,
            resolvedTimeZone: activeDiscoveryContext?.timeZone ?? activeFilters.location.timeZone,
            providerHealth: health,
          }
        : {
            timeMode: 'FUTURE',
            intentMode: analytics.discovery_intent_mode,
            ...analytics,
            ...locationTrace,
            resolvedTimeZone: activeDiscoveryContext?.timeZone ?? activeFilters.location.timeZone,
            providerHealth: health,
            rawCandidateCount: rawCandidates.length,
            eligibleCount,
          };
      lastDiscoveryTrace.current = trace;
      if (__DEV__) console.info(`[SponSays discovery] ${JSON.stringify(trace)}`);
    };
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    setStatus('deciding');
    setRecommendation(undefined);

    let candidates = candidatePool.current;
    let acquiredSurprise: SurpriseDiscoveryResult | undefined;
    let surpriseDiscoveryOptions: SurpriseDiscoveryOptions | undefined;
    let diagnosticCandidates: readonly DiscoveryCandidate[] = candidates ?? [];
    if (!candidates) {
      lastDiscoveryTrace.current = undefined;
      const location = await resolveDiscoverySearchContext(activeFilters.location, {
          getCurrentLocation: getDiscoveryLocation,
          resolveCurrentTimeZone: async (current) => (
            await resolveCurrentLocationTimeZone(
              current.latitude,
              current.longitude,
              {
                resolveServerTimeZone: async (latitude, longitude) => {
                  const result = await resolveLocationTimeZone(latitude, longitude);
                  return result.ok ? result.value : undefined;
                },
              },
            )
          )?.timeZone,
        });
        if (authChanged()) return;
        if (!location) {
          setProviderMessage(activeFilters.location.mode === 'destination'
            ? "We couldn't confirm that destination. Choose another result."
            : "We couldn't confirm your local time. Try again.");
          setStatus('provider-error');
          return;
        }
        setLocationLabel(getIdleDiscoveryLocationLabel(activeFilters.location, true));
        if (activeFilters.location.mode === 'current') {
          const { timeZone } = location;
          try {
            const localizedFilters: DiscoveryFilters = {
              ...activeFilters,
              location: { mode: 'current', label: 'Current location', timeZone },
            };
            activeFilters = activeFilters.timeMode === 'NOW'
              ? materializeDiscoveryTime(localizedFilters, discoveryNow)
              : {
                  ...localizedFilters,
                  requestedDateTime: resolveZonedDateTime(
                    activeFilters.requestedLocalDate,
                    activeFilters.requestedLocalTime,
                    timeZone,
                  ),
                };
            setFilters(activeFilters);
          } catch {
            setProviderMessage('That time cannot be interpreted safely in your current timezone. Adjust When and try again.');
            setStatus('provider-error');
            return;
          }
        }
        const resolvedDiscoveryContext = createDoDiscoveryContext(location, query, activeFilters);
        if (!resolvedDiscoveryContext) {
          setProviderMessage(activeFilters.location.mode === 'destination'
            ? "We couldn't search that destination right now. Try again."
            : "We couldn't confirm your discovery context. Try again.");
          setStatus('provider-error');
          return;
        }
        activeDiscoveryContext = resolvedDiscoveryContext;
        discoveryContext.current = activeDiscoveryContext;
        const constraints = mapDiscoveryFiltersToConstraints(activeFilters);
        const availabilityMinutes = getEffectiveAvailabilityMinutes(
          activeFilters.timeMode,
          constraints.availableMinutes,
        ) ?? 360;
        const intelligenceOptions = {
          radiusMeters: searchRadiusKm * 1_000,
          availabilityMinutes,
          nowWindowMinutes: DEFAULT_WHATS_ON_NOW_CONTROLS.nowWindowMinutes,
        };
        surpriseDiscoveryOptions = intelligenceOptions;
        let rawCandidates: DiscoveryCandidate[];
        let suppliedCanonicalCandidates: readonly ActivityCandidate[] = [];
        let discoveryMessage: string | undefined;
        if (useAiWebPilot) {
          const webEvidence = await acquireClassifiedWebEvidence(
            activeDiscoveryContext, discoveryNow, undefined, 'AI_WEB_PILOT',
          );
          if (authChanged()) return;
          suppliedCanonicalCandidates = webEvidence.canonicalCandidates;
          rawCandidates = [...webEvidence.recommendationCandidates];
          providerHealth.current = webEvidence.diagnostics.status === 'SUCCESS' ? 'HEALTHY' : 'UNAVAILABLE';
          placeProviderHealth = providerHealth.current;
          const environment = rawCandidates.length
            ? await supabaseEnvironmentalContextProvider.getContext(
                activeDiscoveryContext.searchCenter, activeDiscoveryContext.requestedDateTime,
              )
            : undefined;
          if (authChanged()) return;
          environmentalContext.current = environment;
          discoveryMessage = NO_VERIFIED_WEB_PILOT_RESULT;
        } else if (getPlaceDiscoveryStrategy(query) === 'broad_nearby') {
          const [surpriseResult, webEvidence, environment] = await Promise.all([
            discoverSurpriseCandidates(activeDiscoveryContext, intelligenceOptions, {
              maps: googleMapsIntelligenceProvider,
              events: ticketmasterEventIntelligenceProvider,
            }),
            acquireClassifiedWebEvidence(activeDiscoveryContext, discoveryNow),
            supabaseEnvironmentalContextProvider.getContext(
              activeDiscoveryContext.searchCenter,
              activeDiscoveryContext.requestedDateTime,
            ),
          ]);
          if (authChanged()) return;
          suppliedCanonicalCandidates = webEvidence.canonicalCandidates;
          environmentalContext.current = environment;
          acquiredSurprise = appendSurpriseCandidates(
            surpriseResult,
            webEvidence.recommendationCandidates,
            'official_web',
          );
          semanticGrounding = acquiredSurprise.semanticGrounding;
          placeProviderHealth = acquiredSurprise.providerHealth;
          providerHealth.current = acquiredSurprise.providerHealth === 'HEALTHY'
            ? 'HEALTHY'
            : acquiredSurprise.providerHealth === 'UNAVAILABLE' || acquiredSurprise.providerHealth === 'MISCONFIGURED'
              ? 'UNAVAILABLE'
              : 'DEGRADED';
          rawCandidates = acquiredSurprise.candidates;
          discoveryMessage = acquiredSurprise.message;
        } else {
          const placeDiscoveryStrategy = getPlaceDiscoveryStrategy(query);
          const placePromise = googleMapsIntelligenceProvider.discoverStructured(
            activeDiscoveryContext,
            { ...intelligenceOptions, maxCandidates: TYPED_PLACE_CANDIDATES, strategy: placeDiscoveryStrategy },
          );
          const sourceStrategy = getDiscoverySourceStrategy(query);
          const includesEvents = sourceStrategy === 'events_and_places';
          const eventPromise = includesEvents
            ? ticketmasterEventIntelligenceProvider.discover(activeDiscoveryContext, {
                ...intelligenceOptions,
                maxCandidates: EVENT_CANDIDATES,
              })
            : Promise.resolve({ candidates: [], health: 'HEALTHY' as const });
          const [places, events, webEvidence, environment] = await Promise.all([
            placePromise,
            eventPromise,
            acquireClassifiedWebEvidence(activeDiscoveryContext, discoveryNow),
            supabaseEnvironmentalContextProvider.getContext(
              activeDiscoveryContext.searchCenter,
              activeDiscoveryContext.requestedDateTime,
            ),
          ]);
          if (authChanged()) return;
          suppliedCanonicalCandidates = webEvidence.canonicalCandidates;
          environmentalContext.current = environment;
          semanticGrounding = places.semanticGrounding;
          placeProviderHealth = places.health;
          const requestedProviderResults = [places, ...(includesEvents ? [events] : [])];
          providerHealth.current = requestedProviderResults.every((result) => result.health === 'HEALTHY')
            ? 'HEALTHY'
            : requestedProviderResults.every((result) => result.health === 'UNAVAILABLE')
              ? 'UNAVAILABLE'
              : 'DEGRADED';
          rawCandidates = dedupeDiscoveryCandidates([
            ...places.candidates,
            ...events.candidates,
            ...webEvidence.recommendationCandidates,
          ]);
          discoveryMessage = places.message ?? ('message' in events ? events.message : undefined);
        }
        const canonicalizedSupply = canonicalizeSupply(rawCandidates, suppliedCanonicalCandidates);
        rawCandidates = canonicalizedSupply.candidates;
        suppliedCanonicalCandidates = canonicalizedSupply.canonical;
        if (acquiredSurprise) acquiredSurprise = { ...acquiredSurprise, candidates: rawCandidates };
        diagnosticCandidates = rawCandidates;
        recordDiscoveryTrace(rawCandidates, rawCandidates.length, providerHealth.current);
        if (rawCandidates.length > 0) {
          candidates = rawCandidates;
          setProviderMessage(undefined);
        } else if (activeFilters.location.mode === 'destination') {
          candidates = [];
          const destinationName = location.label.split(',')[0] ?? location.label;
          setProviderMessage(`${destinationName}: ${discoveryMessage ?? 'No eligible places or events matched that destination and time.'}`);
        } else if (providerHealth.current === 'UNAVAILABLE') {
          candidates = [];
          setProviderMessage(discoveryMessage ?? 'Live discovery is unavailable. Try again shortly.');
        } else {
          candidates = [];
          setProviderMessage(discoveryMessage);
      }
      if (!activeDiscoveryContext) {
        setProviderMessage("We couldn't confirm this discovery context. Try again.");
        setStatus('provider-error');
        return;
      }
      candidatePool.current = candidates;
      retainCanonicalPool(candidates, suppliedCanonicalCandidates);
      candidatePoolObservedAt.current = discoveryObservedAt;
      const resolvedCacheKey = buildDiscoveryContextCacheKey({
        authIdentity: decisionAuthIdentity,
        context: activeDiscoveryContext,
        radiusKm: searchRadiusKm,
      });
      candidatePoolKey.current = resolvedCacheKey;
      if (acquiredSurprise) {
        const recentContextKey = buildRecentDiversityContextKey(decisionAuthIdentity, activeDiscoveryContext);
        const exactProviderIdentities = getRecentSurpriseVenueIdentities(recentContextKey, discoveryNow);
        recentContextSnapshot.current = {
          key: recentContextKey,
          entries: getRecentContextDiversityHistory(recentContextKey, discoveryNow),
          exactProviderIdentities,
        };
        const unseenCandidates = excludeRecentSurpriseVenues(
          acquiredSurprise.candidates,
          exactProviderIdentities,
        );
        const exactRecentVenueExclusionCount = acquiredSurprise.candidates.length - unseenCandidates.length;
        const unseenResult = { ...acquiredSurprise, candidates: unseenCandidates };
        surpriseSession.current = createSurpriseCandidateSession(
          resolvedCacheKey,
          unseenResult,
          discoveryNow,
          undefined,
          Math.random,
          exactRecentVenueExclusionCount,
        );
        candidates = [...surpriseSession.current.candidates];
        candidatePool.current = candidates;
        retainCanonicalPool(candidates);
      } else {
        surpriseSession.current = null;
      }
    }

    if (!activeDiscoveryContext) {
      setProviderMessage("We couldn't confirm this discovery context. Try again.");
      setStatus('provider-error');
      return;
    }
    const completedHistoryResult = await completedHistoryPromise;
    if (authChanged()) return;
    if (completedHistoryResult?.data) {
      completedExperienceSnapshot.current = {
        userId: decisionAuthIdentity,
        entries: completedHistoryResult.data,
        loadedAt: discoveryNow.getTime(),
      };
    }
    const completedExperiences = completedExperienceSnapshot.current?.userId === decisionAuthIdentity
      ? completedExperienceSnapshot.current.entries
      : [];
    const revisitCompletedProviderIdentity = selectOccasionalRevisitIdentity(
      completedExperiences,
      [
        decisionAuthIdentity,
        activeDiscoveryContext.locationLabel.toLocaleLowerCase(),
        activeDiscoveryContext.requestedDateTime.slice(0, 10),
      ].join('\u0000'),
    );
    const recentContextKey = buildRecentDiversityContextKey(decisionAuthIdentity, activeDiscoveryContext);
    if (recentContextSnapshot.current?.key !== recentContextKey) {
      recentContextSnapshot.current = {
        key: recentContextKey,
        entries: getRecentContextDiversityHistory(recentContextKey, discoveryNow),
        exactProviderIdentities: getRecentSurpriseVenueIdentities(recentContextKey, discoveryNow),
      };
    }
    const recommendationContext = createRecommendationContext({
      discoveryContext: activeDiscoveryContext,
      maximumDistanceKm: searchRadiusKm,
      rejectedPlaceIds: effectiveRejections,
      recentRecommendations: [...recommendationHistory.current],
      recentContextRecommendations: [...recentContextSnapshot.current.entries],
      completedExperiences,
      revisitCompletedProviderIdentity,
      evidenceObservedAt: candidatePoolObservedAt.current ?? undefined,
    });
    const sessionFields = mapDiscoveryContextToSessionFields(activeDiscoveryContext, searchRadiusKm);
    if (!recommendationContext || !sessionFields) {
      setProviderMessage("We couldn't safely prepare this recommendation. Try again.");
      setStatus('provider-error');
      return;
    }
    if (user) {
      suppressionSnapshot.current = await loadCandidateSuppressionSnapshot(
        candidates ?? [],
        suppressionSnapshot.current,
      );
      if (authChanged()) return;
    }
    const resultControlOptions = {
      ...(suppressionSnapshot.current ? { suppressionProvider: suppressionSnapshot.current } : {}),
      evidenceFor: (candidate: DiscoveryCandidate) => ({
        activityCandidate: findActivityCandidate(canonicalCandidatePool.current ?? [], candidate),
        environmentalContext: environmentalContext.current,
        environmentalAssessmentRequired: true,
      }),
    };
    let sharedEligibilityPool = buildResultControlledPool(
      candidates ?? [],
      createEligibilityContextFromRecommendation(recommendationContext, discoveryNow),
      resultControlOptions,
    );
    if (acquiredSurprise && surpriseSession.current && surpriseDiscoveryOptions &&
      shouldExpandSurpriseDiscovery(sharedEligibilityPool.eligibleCandidates)) {
      acquiredSurprise = await expandSurpriseCandidateDiscovery(
        activeDiscoveryContext,
        surpriseDiscoveryOptions,
        { maps: googleMapsIntelligenceProvider, events: ticketmasterEventIntelligenceProvider },
        acquiredSurprise,
      );
      if (authChanged()) return;
      const unseenCandidates = excludeRecentSurpriseVenues(
        acquiredSurprise.candidates,
        recentContextSnapshot.current.exactProviderIdentities,
      );
      const exactRecentVenueExclusionCount = acquiredSurprise.candidates.length - unseenCandidates.length;
      const previousSession = surpriseSession.current;
      surpriseSession.current = createSurpriseCandidateSession(
        previousSession.discoveryContextKey,
        { ...acquiredSurprise, candidates: unseenCandidates },
        new Date(previousSession.generatedAt),
        previousSession.sessionId,
        Math.random,
        exactRecentVenueExclusionCount,
      );
      candidates = [...surpriseSession.current.candidates];
      candidatePool.current = candidates;
      retainCanonicalPool(candidates);
      diagnosticCandidates = acquiredSurprise.candidates;
      providerHealth.current = acquiredSurprise.providerHealth === 'HEALTHY'
        ? 'HEALTHY'
        : acquiredSurprise.providerHealth === 'UNAVAILABLE' || acquiredSurprise.providerHealth === 'MISCONFIGURED'
          ? 'UNAVAILABLE'
          : 'DEGRADED';
      placeProviderHealth = acquiredSurprise.providerHealth;
      if (user) {
        suppressionSnapshot.current = await loadCandidateSuppressionSnapshot(
          candidates,
          suppressionSnapshot.current,
        );
        if (authChanged()) return;
      }
      sharedEligibilityPool = buildResultControlledPool(
        candidates,
        createEligibilityContextFromRecommendation(recommendationContext, discoveryNow),
        {
          ...(suppressionSnapshot.current ? { suppressionProvider: suppressionSnapshot.current } : {}),
          evidenceFor: (candidate) => ({
            activityCandidate: findActivityCandidate(canonicalCandidatePool.current ?? [], candidate),
            environmentalContext: environmentalContext.current,
            environmentalAssessmentRequired: true,
          }),
        },
      );
    }
    const hardEligibleCount = sharedEligibilityPool.eligibleCandidates.length;
    // The exact pool passed to selection must retain Result Controls decisions.
    // Typed searches do not create a Surprise session, but still need the same
    // environmental, suppression and source-policy exclusions before selection.
    let balancedRecommendationCandidates = sharedEligibilityPool.eligibleCandidates;
    if (surpriseSession.current) {
      const recommendationPool = buildSurpriseRecommendationPool(
        surpriseSession.current,
        sharedEligibilityPool.eligibleCandidates,
      );
      surpriseSession.current = recommendationPool.session;
      balancedRecommendationCandidates = recommendationPool.candidates;
    }
    const recommendationCandidates = balancedRecommendationCandidates;
    const eligibilityDiagnostics = createDiscoveryEligibilityDiagnostics({
      candidates: diagnosticCandidates,
      timeMode: activeFilters.timeMode,
      requestedDateTime: activeDiscoveryContext.requestedDateTime,
      timeZone: activeDiscoveryContext.timeZone,
      availabilityMinutes: recommendationContext.availableMinutes ?? 360,
      query,
      providerHealth: providerHealth.current,
      placeProviderHealth,
      eligibleCount: hardEligibleCount,
      now: discoveryNow,
    });
    lastDiscoveryTrace.current = {
      ...lastDiscoveryTrace.current,
      ...eligibilityDiagnostics,
      ...sharedEligibilityPool.diagnostics,
      ...(suppressionSnapshot.current
        ? {
            suppressionHealth: suppressionSnapshot.current.health,
            suppressionRequestedCount: suppressionSnapshot.current.diagnostics.requestedCount,
            suppressionCheckedCount: suppressionSnapshot.current.diagnostics.checkedCount,
            suppressionUnknownCount: suppressionSnapshot.current.diagnostics.unknownCount,
          }
        : {}),
      eligibleCount: hardEligibleCount,
      ...(surpriseSession.current
        ? createSurpriseDiscoveryTrace(
            surpriseSession.current,
            sharedEligibilityPool.eligibleCandidates,
            activeDiscoveryContext,
            balancedRecommendationCandidates.length,
          )
        : {}),
    };
    if (__DEV__) console.info(`[SponSays discovery eligibility] ${JSON.stringify(lastDiscoveryTrace.current)}`);
    const providerContractRecovery = hardEligibleCount === 0 && eligibilityDiagnostics.providerDataIncomplete;
    let session = persistenceSession.current;
    const capturedDiscoveryContext = activeDiscoveryContext;

    decisionLifecycle.current.schedule(requestId, 450, () => {
      void (async () => {
        if (authChanged()) return;
        const invariant = surpriseSession.current
          ? applyFinalEmptySurpriseOutdoorInvariant(recommendationCandidates, capturedDiscoveryContext)
          : { candidates: recommendationCandidates, rejectedCount: 0 };
        if (surpriseSession.current && invariant.rejectedCount > 0) {
          surpriseSession.current = recordFinalOutdoorInvariantRejects(
            surpriseSession.current,
            invariant.rejectedCount,
          );
        }
        const activeCandidates = invariant.candidates;
        const next = makeRecommendation(
          activeCandidates,
          recommendationContext,
          Math.random,
          undefined,
          discoveryNow,
        );
        if (next) {
          const canonical = findActivityCandidate(canonicalCandidatePool.current ?? [], next.place);
          const expected = canonical ? captureFinalistIdentitySnapshot(canonical) : undefined;
          if (!canonical || !expected?.valid) {
            if (!authChanged()) {
              setProviderMessage("We couldn't safely verify that recommendation. Try again.");
              setRecommendation(undefined);
              setStatus('provider-error');
            }
            return;
          }
          const validation = await multiSourceDiscoveryPipeline.finalValidate(
            canonical,
            capturedDiscoveryContext,
            createEnvironmentalFinalRecommendationValidator(environmentalContext.current),
            expected.snapshot,
            discoveryNow,
          );
          if (authChanged()) return;
          if (!validation.valid) {
            if (__DEV__) {
              console.info(`[SponSays finalist validation] ${JSON.stringify({
                candidateId: next.place.providerId ?? next.place.id,
                reason: validation.reason,
                field: validation.field,
              })}`);
            }
            setProviderMessage("We couldn't safely verify that recommendation. Try again.");
            setRecommendation(undefined);
            setStatus('provider-error');
            return;
          }
        }
        if (authChanged()) return;
        setRecommendation(next);
        if (!next && useAiWebPilot) {
          setProviderMessage(NO_VERIFIED_WEB_PILOT_RESULT);
        } else if (!next && providerContractRecovery) {
          setProviderMessage("We couldn't verify opening hours for this search. Try again shortly.");
        }
        setStatus(next
          ? 'result'
          : useAiWebPilot ? 'empty' : providerContractRecovery || ((candidates?.length ?? 0) === 0 && providerHealth.current !== 'HEALTHY')
            ? 'provider-error'
            : 'empty');
        if (!next) return;
        if (surpriseSession.current) {
          surpriseSession.current = markSurpriseCandidateShown(surpriseSession.current, next.place);
          lastDiscoveryTrace.current = {
            ...lastDiscoveryTrace.current,
            ...createSurpriseDiscoveryTrace(
              surpriseSession.current,
              sharedEligibilityPool.eligibleCandidates,
              activeDiscoveryContext,
              balancedRecommendationCandidates.length,
            ),
          };
          rememberRecentSurpriseVenueIdentity(
            recentContextKey,
            getCandidateProviderIdentity(next.place),
            discoveryNow,
          );
        }
        const rawCandidateCount = typeof lastDiscoveryTrace.current?.rawCandidateCount === 'number'
          ? lastDiscoveryTrace.current.rawCandidateCount
          : activeCandidates.length;
        const diversityTrace = getEmptySurpriseDiagnostics(
          activeCandidates,
          recommendationContext,
          next,
          Math.max(0, effectiveRankPosition - 1),
          rawCandidateCount,
        );
        if (__DEV__ && diversityTrace) console.info(`[SponSays empty surprise] ${JSON.stringify(diversityTrace)}`);
        const historyEntry = createRecommendationHistoryEntry(next.place);
        recommendationHistory.current = [
          ...recommendationHistory.current,
          historyEntry,
        ];
        rememberRecentContextRecommendation(recentContextKey, historyEntry);
        if (__DEV__) console.info(`[SponSays discovery] source=${next.place.provider ?? 'mock'} providerPlaceId=${next.place.providerId ?? next.place.id} health=${providerHealth.current}`);
        if (__DEV__ && lastDiscoveryTrace.current) {
          console.info(`[SponSays discovery] ${JSON.stringify({
            ...lastDiscoveryTrace.current,
            selectedCandidateId: next.place.providerId ?? next.place.id,
          })}`);
        }
        const recommendationId = decisionAuthIdentity ? createPersistenceId() : null;
        currentRecommendationId.current = recommendationId;
        const createSessionForReveal = Boolean(decisionAuthIdentity && !session);
        if (decisionAuthIdentity && !session) {
          session = { id: createPersistenceId(), writable: true };
          persistenceSession.current = session;
        }
        const capturedSession = session;
        if (recommendationId && capturedSession) {
          const capturedRecommendationId = recommendationId;
          const persistence = persistenceCoordinator.current?.commitShownRecommendation(decisionAuthIdentity!, {
            ...(createSessionForReveal
              ? {
                  createSession: async (expectedUserId: string) => {
                    const result = await createRecommendationSession({
                      id: capturedSession.id,
                      latitude: capturedDiscoveryContext.searchCenter.latitude,
                      longitude: capturedDiscoveryContext.searchCenter.longitude,
                      ...sessionFields,
                      spontaneityMode: CURRENT_RECOMMENDATION_BEHAVIOUR,
                    }, expectedUserId);
                    capturedSession.writable = result.authenticated && !result.error;
                    return capturedSession.writable;
                  },
                }
              : {}),
            persistShownRecommendation: async (expectedUserId) => {
              if (!capturedSession.writable) return false;
              const result = await persistShownRecommendation({
                id: capturedRecommendationId,
                sessionId: capturedSession.id,
                recommendation: next,
                rankPosition: effectiveRankPosition,
              }, expectedUserId);
              return result.authenticated && !result.error && Boolean(result.data);
            },
          });
          if (persistence) trackRecommendationPersistence(capturedRecommendationId, persistence);
        }
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      })();
    });
  };

  // The auth event updates the identity and resets the engine before the first search.
  useEffect(() => {
    if (!waitingForGuest) return;
    if (focused && !user?.is_anonymous) return;
    const resume = setTimeout(() => {
      setWaitingForGuest(false);
      if (focused) void decide();
      else {
        decisionLifecycle.current.invalidate();
        setStatus('idle');
      }
    }, 0);
    return () => clearTimeout(resume);
    // Only the guest handoff starts this request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused, waitingForGuest, user?.id, user?.is_anonymous]);

  useEffect(() => {
    if (!initialDecision) return undefined;
    // The staged map draft starts one decision; later decision calls are explicit replacements.
    const initialDecisionTimer = setTimeout(() => void decide(), 0);
    // Deferring until the mounted route is stable keeps React development remounts
    // from cancelling the only Explore-triggered decision request.
    return () => clearTimeout(initialDecisionTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDecision]);

  const advanceFromCurrentRecommendation = (persistRejection: boolean) => {
    if (!recommendation) return;
    const recommendationId = currentRecommendationId.current;
    if (persistRejection && user && recommendationId) {
      const userId = user.id;
      void persistenceCoordinator.current?.enqueueCommittedOperation(
        userId,
        (expectedUserId) => markRecommendationRejected(recommendationId, expectedUserId),
      );
    }
    const rejectedProviderId = recommendation.place.providerId ?? recommendation.place.id;
    const nextRejectedIds = [...rejectedIds, rejectedProviderId];
    setRejectedIds(nextRejectedIds);

    if (replacementCount >= MAX_REPLACEMENTS_PER_SESSION) {
      setStatus('limit');
      setRecommendation(undefined);
      return;
    }

    setReplacementCount((count) => count + 1);
    void decide(nextRejectedIds, replacementCount + 2);
  };

  const rejectRecommendation = () => advanceFromCurrentRecommendation(true);

  const reportRecommendation = async (
    reason: RecommendationReportReason,
    notes: string,
  ): Promise<ModerationActionResult> => {
    const recommendationId = currentRecommendationId.current;
    if (!user || !recommendation || recommendation.place.provider === 'mock' || !recommendationId) {
      return { success: false, message: "We couldn't submit that report right now. Try again." };
    }
    const persisted = await waitForRecommendationPersistence(recommendationId);
    if (!persisted || currentRecommendationId.current !== recommendationId) {
      return { success: false, message: "We couldn't submit that report right now. Try again." };
    }
    const result = await createRecommendationReport({ recommendationId, reason, notes });
    if (!result.authenticated || result.error || !result.data) {
      return {
        success: false,
        message: result.error?.message ?? "We couldn't submit that report right now. Try again.",
      };
    }
    setProviderMessage("Thanks — we'll review it.");
    advanceFromCurrentRecommendation(false);
    return { success: true };
  };

  const blockRecommendation = async (): Promise<ModerationActionResult> => {
    if (!user || !recommendation || recommendation.place.provider === 'mock') {
      return { success: false, message: "We couldn't save that block right now. Try again." };
    }
    const identity = {
      provider: recommendation.place.provider,
      providerId: recommendation.place.providerId,
    };
    const result = await blockCandidateForCurrentUser(identity);
    if (!result.authenticated || result.error || !result.data) {
      return {
        success: false,
        message: result.error?.message ?? "We couldn't save that block right now. Try again.",
      };
    }
    suppressionSnapshot.current = addPersonalBlockToSuppressionSnapshot(
      suppressionSnapshot.current,
      identity,
    );
    setProviderMessage("Okay — you won't see that again.");
    advanceFromCurrentRecommendation(false);
    return { success: true };
  };

  const acceptRecommendation = () => {
    if (!recommendation || !user) return;
    const recommendationId = currentRecommendationId.current;
    const routeKey = recommendationId ?? createPersistenceId();
    const activeContext = discoveryContext.current;
    const planned = buildPlannedExperience(
      recommendation,
      activeContext?.requestedDateTime ?? filters.requestedDateTime,
      routeKey,
      activeContext?.timeZone ?? filters.location.timeZone,
    );
    const now = new Date().toISOString();
    cachePlannedExperience({ ...planned, userId: user.id, createdAt: now, updatedAt: now });
    const userId = user.id;
    void persistenceCoordinator.current?.enqueueCommittedOperation(userId, async (expectedUserId) => {
      if (recommendationId) await markRecommendationAccepted(recommendationId, expectedUserId);
      await createMyPlannedExperience(planned, expectedUserId);
    });
    cacheRecommendation(routeKey, recommendation);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    invalidateDiscoverySession();
    const recommendationRoute = {
      pathname: '/recommendation/[id]',
      params: {
        id: routeKey,
        planId: planned.id,
      },
    } as const;
    if (initialDecision) router.replace(recommendationRoute);
    else router.push(recommendationRoute);
  };

  const resetSession = useCallback(() => {
    setWaitingForGuest(false);
    decisionLifecycle.current.invalidate();
    setStatus('idle');
    setRecommendation(undefined);
    setRejectedIds([]);
    setReplacementCount(0);
    persistenceSession.current = null;
    currentRecommendationId.current = null;
    recommendationHistory.current = [];
    recentContextSnapshot.current = null;
    candidatePool.current = null;
    canonicalCandidatePool.current = null;
    environmentalContext.current = undefined;
    candidatePoolKey.current = null;
    candidatePoolObservedAt.current = null;
    suppressionSnapshot.current = null;
    surpriseSession.current = null;
    discoveryContext.current = null;
    setProviderMessage(undefined);
    providerHealth.current = 'HEALTHY';
    setLocationLabel(getIdleDiscoveryLocationLabel(filters.location, Boolean(user)));
  }, [filters.location, user]);

  const closeDecision = useCallback(() => {
    resetSession();
    if (initialDecision) router.back();
  }, [initialDecision, resetSession]);

  useFocusEffect(
    useCallback(() => {
      if (status === 'idle') return undefined;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        closeDecision();
        return true;
      });
      return () => subscription.remove();
    }, [closeDecision, status]),
  );

  if (status !== 'idle') {
    const decisionSurface = (
      <>
        <View style={styles.revealHeader}>
          <BrandMark compact />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close recommendation"
            onPress={closeDecision}
            style={styles.closeButton}
          >
            <Ionicons name="close" size={22} color={colors.charcoal} />
          </Pressable>
        </View>

        {providerMessage && status !== 'provider-error' && status !== 'deciding' && !(status === 'empty' && isAiWebPilotSearch(query)) ? (
          <Text accessibilityLiveRegion="polite" style={styles.providerMessage}>{providerMessage}</Text>
        ) : null}

        {status === 'deciding' ? (
          <View style={styles.deciding} accessibilityLiveRegion="polite">
            <DecisionMark />
            <Text style={styles.decidingTitle}>SponSays is deciding…</Text>
          </View>
        ) : status === 'result' && recommendation ? (
          <View style={styles.resultContent}>
            <Text style={styles.resultEyebrow}>SPONSAYS…</Text>
            <RevealCard
              recommendation={recommendation}
              canReplace={replacementCount < MAX_REPLACEMENTS_PER_SESSION}
              moderationEnabled={Boolean(user && recommendation.place.provider !== 'mock')}
              onAccept={acceptRecommendation}
              onAdjust={closeDecision}
              onBlock={blockRecommendation}
              onReject={rejectRecommendation}
              onReport={reportRecommendation}
            />
          </View>
        ) : (
          <View style={styles.messageCard}>
            <DecisionMark />
            <Text style={styles.messageTitle}>
              {status === 'limit'
                ? 'Let’s change the vibe.'
                : status === 'provider-error'
                  ? user ? 'Live discovery needs another go.' : 'Live guest search is unavailable.'
                  : filters.timeMode === 'NOW'
                    ? 'Nothing suitable is available right now.'
                    : 'Nothing fits all of that.'}
            </Text>
            <Text style={styles.messageCopy}>
              {status === 'limit'
                ? 'We’re clearly missing it. Change one thing and I’ll make another call.'
                : status === 'provider-error'
                  ? providerMessage ?? 'Try again in a moment or adjust the location.'
                  : isAiWebPilotSearch(query)
                    ? NO_VERIFIED_WEB_PILOT_RESULT
                    : 'Try a broader idea or relax one filter and I’ll make another call.'}
            </Text>
            <PrimaryButton label="ADJUST SEARCH" onPress={closeDecision} />
          </View>
        )}
      </>
    );

    if (initialDecision) {
      return (
        <View style={styles.overlayRoot}>
          <BlurView
            blurMethod="dimezisBlurViewSdk31Plus"
            intensity={32}
            tint="light"
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={styles.overlayScrim} />
          <SafeAreaView style={styles.overlaySafeArea}>
            <ScrollView
              alwaysBounceVertical={false}
              contentContainerStyle={styles.overlayScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View accessibilityViewIsModal style={styles.overlayWindow}>
                {decisionSurface}
              </View>
            </ScrollView>
          </SafeAreaView>
        </View>
      );
    }

    return <ScreenContainer contentStyle={styles.revealPage}>{decisionSurface}</ScreenContainer>;
  }

  return (
    <>
      <ScreenContainer contentStyle={styles.page} keyboardAware>
        <View style={styles.header}>
          <BrandMark compact />
        </View>

        <View style={styles.hero}>
          <Text style={styles.heroTitle}>What should we do?</Text>
          <Text style={styles.heroCopy}>Give me an idea, or leave it blank and let me surprise you.</Text>
        </View>

        <View style={styles.searchSection}>
          <View style={styles.searchRow}>
            <View style={styles.searchField}>
              <Ionicons name="sparkles-outline" size={20} color={colors.blueDark} />
              <TextInput
                accessibilityLabel="Search or leave blank to be surprised"
                autoCapitalize="sentences"
                enterKeyHint="go"
                onChangeText={(nextQuery) => {
                  setQuery(nextQuery);
                  invalidateDiscoverySession();
                }}
                onSubmitEditing={() => void decide()}
                placeholder="Search an idea..."
                placeholderTextColor={colors.charcoalMuted}
                returnKeyType="go"
                style={styles.searchInput}
                value={query}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Filters"
              onPress={() => setFiltersVisible(true)}
              style={({ pressed }) => [styles.filterButton, pressed && styles.filterPressed]}
            >
              <Ionicons name="options-outline" size={23} color={colors.blueDark} />
            </Pressable>
          </View>
          <View style={styles.filterSummary} accessibilityLabel={`Selected filters: ${formatDiscoveryFilterSummary(filters)}`}>
            <Ionicons name="time-outline" size={15} color={colors.charcoalMuted} />
            <Text style={styles.filterSummaryText}>{formatDiscoveryFilterSummary(filters)}</Text>
          </View>
        </View>

        <View style={styles.actionSection}>
          <PrimaryButton
            label="SponSays"
            onPress={() => void decide()}
            accessibilityHint="Ask SponSays to decide on one experience from your idea and filters"
          />
          <Text style={styles.actionNote}>One recommendation. That’s the point.</Text>
        </View>

        <View style={styles.discoveryCard}>
          <View style={styles.discoveryIcon}>
            <Ionicons name="navigate" size={18} color={colors.blueDark} />
          </View>
          <View style={styles.discoveryCopy}>
            <Text style={styles.discoveryTitle}>
              {user && !user.is_anonymous ? 'Real places when live discovery is configured' : 'Guest mode · Sign in anytime from Me'}
            </Text>
            <Text style={styles.discoveryDetail}>
              {filters.location.mode === 'destination'
                ? `Planning in ${locationLabel}`
                : 'Location is requested only when you SponSay'}
            </Text>
          </View>
          <Ionicons name="checkmark-circle" size={20} color={colors.blueDark} />
        </View>
      </ScreenContainer>
      {filtersVisible ? (
        <DiscoveryFilterModal
          filters={filters}
          visible
          onApply={(nextFilters) => {
            if (__DEV__) {
              console.info(`[destination] Do state received label=${nextFilters.location.label} timezone=${nextFilters.location.timeZone} mode=${nextFilters.location.mode}`);
            }
            setFilters(nextFilters);
            invalidateDiscoverySession(nextFilters.location);
            setFiltersVisible(false);
          }}
          onClose={() => setFiltersVisible(false)}
        />
      ) : null}
    </>
  );
}

function DecisionMark() {
  return (
    <View style={styles.decisionMark}>
      <Text style={styles.markSpark}>✦</Text>
    </View>
  );
}

function RevealCard({
  recommendation,
  canReplace,
  moderationEnabled,
  onAccept,
  onAdjust,
  onBlock,
  onReject,
  onReport,
}: {
  recommendation: RecommendationResult;
  canReplace: boolean;
  moderationEnabled: boolean;
  onAccept: () => void;
  onAdjust: () => void;
  onBlock: () => Promise<ModerationActionResult>;
  onReject: () => void;
  onReport: (reason: RecommendationReportReason, notes: string) => Promise<ModerationActionResult>;
}) {
  const { place } = recommendation;
  return (
    <View style={styles.revealCard}>
      <View style={styles.cardContent}>
        <View style={styles.cardHeadingRow}>
          <Text style={styles.cardTitle}>{place.name}</Text>
          {moderationEnabled ? (
            <RecommendationModerationActions onBlock={onBlock} onReport={onReport} />
          ) : null}
        </View>
        <CandidateSourceSummary
          candidate={place}
          compact
          presentationContext={recommendation.presentationContext}
          showLocation
          showHeroImage
        />
        <PrimaryButton
          label="View Experience"
          onPress={onAccept}
          accessibilityHint="Open the action view for this recommendation"
        />
        {canReplace ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Show me another"
            onPress={onReject}
            style={({ pressed }) => [styles.rejectButton, pressed && styles.rejectPressed]}
          >
            <Text style={styles.rejectText}>Show me another</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Adjust search"
            onPress={onAdjust}
            style={({ pressed }) => [styles.rejectButton, pressed && styles.rejectPressed]}
          >
            <Text style={styles.rejectText}>Adjust search</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: spacing.md, paddingBottom: spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center' },
  hero: { gap: spacing.sm, marginTop: spacing.xxl },
  heroTitle: { ...typography.display, color: colors.charcoal, maxWidth: 300 },
  heroCopy: { ...typography.body, color: colors.charcoalSoft },
  searchSection: {
    gap: spacing.sm,
    marginTop: spacing.xxl,
  },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  searchField: {
    flex: 1,
    minHeight: controlHeights.input,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  searchInput: { ...typography.body, flex: 1, color: colors.charcoal, paddingVertical: spacing.sm },
  filterButton: {
    width: controlHeights.icon,
    height: controlHeights.icon,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.blue,
    borderRadius: radius.lg,
    backgroundColor: colors.blueSoft,
  },
  filterPressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
  filterSummary: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xxs },
  filterSummaryText: { ...typography.caption, color: colors.charcoalSoft },
  actionSection: { gap: spacing.sm, marginTop: spacing.lg },
  actionNote: { ...typography.bodySmall, color: colors.charcoalMuted, textAlign: 'center' },
  discoveryCard: {
    minHeight: 86,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xxl,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.blueSoft,
  },
  discoveryIcon: {
    width: controlHeights.icon,
    height: controlHeights.icon,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  discoveryCopy: { flex: 1, gap: spacing.xxs },
  discoveryTitle: { ...typography.bodyStrong, color: colors.charcoal },
  discoveryDetail: { ...typography.bodySmall, color: colors.charcoalMuted },
  revealPage: { minHeight: '100%', paddingTop: spacing.md, paddingBottom: spacing.xl },
  overlayRoot: { flex: 1, backgroundColor: 'transparent' },
  overlayScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(31, 31, 35, 0.16)',
  },
  overlaySafeArea: { flex: 1 },
  overlayScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
  },
  overlayWindow: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    backgroundColor: 'rgba(255, 246, 230, 0.96)',
    ...shadows.card,
  },
  revealHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  providerMessage: { ...typography.caption, color: colors.charcoalSoft, marginTop: spacing.sm, textAlign: 'center' },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  deciding: { minHeight: 440, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxl },
  decidingTitle: { ...typography.heading1, color: colors.charcoal, marginTop: spacing.xl, textAlign: 'center' },
  decisionMark: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  markSpark: { color: colors.brandForeground, fontSize: 28 },
  resultContent: { alignItems: 'center', paddingTop: spacing.sm },
  resultEyebrow: { ...typography.eyebrow, color: colors.blueDark, marginBottom: spacing.xs },
  revealCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  cardContent: { padding: spacing.sm, gap: spacing.sm },
  cardHeadingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  cardTitle: { ...typography.recommendationTitle, color: colors.charcoal, flex: 1 },
  rejectButton: { minHeight: controlHeights.secondary, alignItems: 'center', justifyContent: 'center' },
  rejectPressed: { opacity: 0.65 },
  rejectText: { ...typography.bodyStrong, color: colors.charcoalSoft },
  messageCard: {
    minHeight: 420,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  messageTitle: { ...typography.heading1, color: colors.charcoal, textAlign: 'center', marginTop: spacing.md },
  messageCopy: { ...typography.body, color: colors.charcoalSoft, textAlign: 'center', maxWidth: 340 },
});
