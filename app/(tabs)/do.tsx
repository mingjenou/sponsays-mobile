import { useEffect, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PrimaryButton } from '@/src/components/buttons/PrimaryButton';
import { ExperienceArtwork } from '@/src/components/cards/ExperienceArtwork';
import { CandidateSourceSummary } from '@/src/components/cards/CandidateSourceSummary';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { BrandMark } from '@/src/components/typography/BrandMark';
import { MAX_REPLACEMENTS_PER_SESSION } from '@/src/constants/recommendations';
import { DiscoveryFilterModal } from '@/src/features/discovery/DiscoveryFilterModal';
import {
  createAuthDiscoveryReset,
  getDiscoveryProviderMode,
} from '@/src/features/discovery/authDiscoveryState';
import {
  formatDiscoveryFilterSummary,
  mapDiscoveryFiltersToConstraints,
  mapDiscoveryContextToSessionFields,
} from '@/src/features/discovery/intent';
import { createDefaultDiscoveryFilters } from '@/src/features/discovery/options';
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
import { ADELAIDE_FALLBACK_LOCATION, getDiscoveryLocation } from '@/src/features/discovery/locationService';
import { buildDiscoveryContextCacheKey } from '@/src/features/discovery/cacheKey';
import { resolveZonedDateTime } from '@/src/features/discovery/zonedWhen';
import {
  createWhatsOnNowTrace,
  DEFAULT_WHATS_ON_NOW_CONTROLS,
  filterWhatsOnNowCandidates,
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
import { getDoSearchRadiusMeters } from '@/src/features/recommendations/distanceStrategy';
import {
  createRecommendationHistoryEntry,
  type RecommendationHistoryEntry,
} from '@/src/features/recommendations/recommendationHistory';
import {
  createRecommendationSession,
  markRecommendationAccepted,
  markRecommendationRejected,
  persistShownRecommendation,
} from '@/src/features/recommendations/persistenceService';
import { trackRecommendationPersistence } from '@/src/features/recommendations/persistenceReadiness';
import { cacheRecommendation } from '@/src/features/recommendations/recommendationCache';
import { buildPlannedExperience } from '@/src/features/planned/plannedLifecycle';
import { cachePlannedExperience, saveDemoPlannedExperience } from '@/src/features/planned/plannedCache';
import { createMyPlannedExperience } from '@/src/features/planned/plannedService';
import { ADELAIDE_PLACES } from '@/src/mocks/places';
import { createPersistenceId, logDataError } from '@/src/services/supabase/service';
import { colors, controlHeights, iconSizes, radius, shadows, spacing, typography } from '@/src/theme';
import { formatDuration } from '@/src/utils/formatDuration';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';

type DecisionStatus = 'idle' | 'deciding' | 'result' | 'limit' | 'empty' | 'provider-error';

const DISCOVERY_CANDIDATE_COUNT = 20;

const replacementCopy = (count: number): string => {
  if (count === 1) return 'Okay, another one.';
  if (count === 2) return 'One more?';
  if (count === 3) return 'Another direction, coming up.';
  if (count === MAX_REPLACEMENTS_PER_SESSION) return 'Want a different direction? Adjust the search.';
  return 'Not feeling it? I can make another call.';
};

const formatPrice = (priceLevel?: number): string =>
  priceLevel === undefined ? 'Price unknown' : priceLevel === 0 ? 'Free' : '$'.repeat(priceLevel);

const formatDistance = (distanceKm?: number): string =>
  distanceKm === undefined ? 'Distance unknown' : `${distanceKm} km`;

const formatTime = (minutes?: number): string =>
  minutes === undefined ? 'Time varies' : formatDuration(minutes);

const formatCandidatePrice = (candidate: DiscoveryCandidate): string => {
  if (!isEventCandidate(candidate)) return formatPrice(candidate.priceLevel);
  if (candidate.priceMin === undefined) return 'Price unknown';
  const value = candidate.priceMin === candidate.priceMax || candidate.priceMax === undefined
    ? `${candidate.priceMin}`
    : `${candidate.priceMin}–${candidate.priceMax}`;
  return `${candidate.currency ?? ''} ${value}`.trim();
};

const formatCandidateTime = (candidate: DiscoveryCandidate): string => {
  if (!isEventCandidate(candidate)) return formatTime(candidate.estimatedDurationMinutes);
  return new Intl.DateTimeFormat('en-AU', { timeZone: candidate.timeZone, weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(candidate.startsAt));
};

export default function DoScreen() {
  const { user } = useAuth();
  const authIdentity = user?.id ?? null;
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<DiscoveryFilters>(() => createDefaultDiscoveryFilters());
  const filtersRef = useRef(filters);
  filtersRef.current = filters;
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [status, setStatus] = useState<DecisionStatus>('idle');
  const [recommendation, setRecommendation] = useState<RecommendationResult>();
  const [rejectedIds, setRejectedIds] = useState<string[]>([]);
  const [replacementCount, setReplacementCount] = useState(0);
  const [locationLabel, setLocationLabel] = useState('Adelaide · Demo');
  const [providerMessage, setProviderMessage] = useState<string>();
  const providerHealth = useRef<'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE'>('HEALTHY');
  const lastDiscoveryTrace = useRef<Record<string, unknown> | undefined>(undefined);
  const decisionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const candidatePool = useRef<DiscoveryCandidate[] | null>(null);
  const candidatePoolKey = useRef<string | null>(null);
  const discoveryContext = useRef<DiscoveryContext | null>(null);
  const persistenceQueue = useRef<Promise<void>>(Promise.resolve());
  const persistenceSession = useRef<{ id: string; writable: boolean } | null>(null);
  const currentRecommendationId = useRef<string | null>(null);
  const recommendationHistory = useRef<RecommendationHistoryEntry[]>([]);
  const authGeneration = useRef(0);
  const activeAuthIdentity = useRef<string | null>(authIdentity);

  useEffect(() => {
    const reset = createAuthDiscoveryReset(authIdentity);
    authGeneration.current += 1;
    activeAuthIdentity.current = authIdentity;
    if (decisionTimer.current) clearTimeout(decisionTimer.current);
    decisionTimer.current = null;
    candidatePool.current = reset.candidatePool;
    candidatePoolKey.current = reset.candidatePoolKey;
    discoveryContext.current = reset.discoveryLocation;
    persistenceSession.current = reset.persistenceSession;
    currentRecommendationId.current = reset.currentRecommendationId;
    recommendationHistory.current = [];
    persistenceQueue.current = Promise.resolve();
    setRejectedIds(reset.rejectedIds);
    setReplacementCount(reset.replacementCount);
    setProviderMessage(reset.providerMessage);
    providerHealth.current = reset.providerHealth;
    setRecommendation(reset.recommendation);
    setStatus(reset.status);
    setLocationLabel(getIdleDiscoveryLocationLabel(filtersRef.current.location, Boolean(authIdentity)));
  }, [authIdentity]);

  useEffect(
    () => () => {
      if (decisionTimer.current) clearTimeout(decisionTimer.current);
    },
    [],
  );

  const invalidateDiscoverySession = (locationSelection = filters.location) => {
    if (decisionTimer.current) clearTimeout(decisionTimer.current);
    decisionTimer.current = null;
    candidatePool.current = null;
    candidatePoolKey.current = null;
    discoveryContext.current = null;
    persistenceSession.current = null;
    currentRecommendationId.current = null;
    recommendationHistory.current = [];
    setRejectedIds([]);
    setReplacementCount(0);
    setProviderMessage(undefined);
    providerHealth.current = 'HEALTHY';
    setRecommendation(undefined);
    setStatus('idle');
    setLocationLabel(getIdleDiscoveryLocationLabel(locationSelection, Boolean(user)));
  };

  const enqueuePersistence = (operation: () => Promise<unknown>): Promise<void> => {
    const operationGeneration = authGeneration.current;
    persistenceQueue.current = persistenceQueue.current
      .then(async () => {
        if (authGeneration.current !== operationGeneration) return;
        await operation();
      })
      .catch((error: unknown) => logDataError('persistence-queue', error));
    return persistenceQueue.current;
  };

  const decide = async (rejections = rejectedIds, rankPosition = replacementCount + 1) => {
    const decisionAuthIdentity = authIdentity;
    const decisionGeneration = authGeneration.current;
    const authChanged = () =>
      authGeneration.current !== decisionGeneration ||
      activeAuthIdentity.current !== decisionAuthIdentity;
    const discoveryNow = new Date();
    const searchRadiusKm = getDoSearchRadiusMeters(query) / 1_000;
    let activeFilters = candidatePool.current
      ? filters
      : materializeDiscoveryTime(filters, discoveryNow);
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
      candidatePoolKey.current = null;
      discoveryContext.current = null;
      persistenceSession.current = null;
      currentRecommendationId.current = null;
      recommendationHistory.current = [];
      effectiveRejections = [];
      effectiveRankPosition = 1;
      setRejectedIds([]);
      setReplacementCount(0);
      activeFilters = materializeDiscoveryTime(filters, discoveryNow);
    }
    if (activeFilters !== filters) setFilters(activeFilters);
    let activeDiscoveryContext = discoveryContext.current;
    let semanticGrounding = googleMapsIntelligenceProvider.semantic.status;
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
    if (decisionTimer.current) clearTimeout(decisionTimer.current);

    let candidates = candidatePool.current;
    if (!candidates) {
      lastDiscoveryTrace.current = undefined;
      const providerMode = getDiscoveryProviderMode(decisionAuthIdentity);
      if (providerMode === 'demo' && activeFilters.location.mode === 'destination') {
        setProviderMessage(`${activeFilters.location.label.split(',')[0]} discovery needs a signed-in live session. Adelaide Demo was not substituted.`);
        setStatus('provider-error');
        return;
      }
      if (providerMode === 'live') {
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
        setLocationLabel(location.source === 'labelled_demo_fallback'
          ? 'Adelaide · Demo fallback'
          : getIdleDiscoveryLocationLabel(activeFilters.location, true));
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
          maxCandidates: DISCOVERY_CANDIDATE_COUNT,
          availabilityMinutes,
          nowWindowMinutes: DEFAULT_WHATS_ON_NOW_CONTROLS.nowWindowMinutes,
        };
        const placeDiscoveryStrategy = getPlaceDiscoveryStrategy(query);
        const placePromise = googleMapsIntelligenceProvider.discoverStructured(
          activeDiscoveryContext,
          { ...intelligenceOptions, strategy: placeDiscoveryStrategy === 'broad_nearby' ? 'broad_nearby' : 'text_search' },
        );
        const sourceStrategy = getDiscoverySourceStrategy(query);
        const includesEvents = sourceStrategy === 'events_and_places';
        const eventPromise = includesEvents
          ? ticketmasterEventIntelligenceProvider.discover(activeDiscoveryContext, intelligenceOptions)
          : Promise.resolve({ candidates: [], health: 'HEALTHY' as const });
        const [places, events] = await Promise.all([placePromise, eventPromise]);
        if (authChanged()) return;
        semanticGrounding = places.semanticGrounding;
        const requestedProviderResults = [places, ...(includesEvents ? [events] : [])];
        providerHealth.current = requestedProviderResults.every((result) => result.health === 'HEALTHY')
          ? 'HEALTHY'
          : requestedProviderResults.every((result) => result.health === 'UNAVAILABLE')
            ? 'UNAVAILABLE'
            : 'DEGRADED';
        const rawCandidates = dedupeDiscoveryCandidates([...places.candidates, ...events.candidates]);
        const eligibleCandidates = activeFilters.timeMode === 'NOW'
          ? filterWhatsOnNowCandidates(rawCandidates, discoveryNow)
          : rawCandidates;
        recordDiscoveryTrace(rawCandidates, eligibleCandidates.length, providerHealth.current);
        if (rawCandidates.length > 0) {
          candidates = eligibleCandidates;
          setProviderMessage(eligibleCandidates.length > 0
            ? ('message' in location ? location.message : undefined)
            : 'No open places or current events fit right now.');
        } else if (activeFilters.location.mode === 'destination') {
          candidates = [];
          const destinationName = location.label.split(',')[0] ?? location.label;
          setProviderMessage(`${destinationName}: ${places.message ?? ('message' in events ? events.message : undefined) ?? 'No eligible places or events matched that destination and time.'}`);
        } else if (providerHealth.current === 'UNAVAILABLE') {
          candidates = activeFilters.timeMode === 'NOW'
            ? filterWhatsOnNowCandidates(ADELAIDE_PLACES, discoveryNow)
            : ADELAIDE_PLACES;
          const fallbackSearchContext = {
            mode: 'current',
            ...ADELAIDE_FALLBACK_LOCATION,
            label: 'Adelaide · Demo fallback',
            timeZone: 'Australia/Adelaide',
            source: 'labelled_demo_fallback',
          } as const;
          const fallbackFilters: DiscoveryFilters = {
            ...activeFilters,
            location: { mode: 'current', label: 'Current location', timeZone: 'Australia/Adelaide' },
            ...(activeFilters.timeMode === 'FUTURE'
              ? {
                  requestedDateTime: resolveZonedDateTime(
                    activeFilters.requestedLocalDate,
                    activeFilters.requestedLocalTime,
                    'Australia/Adelaide',
                  ),
                }
              : {}),
          };
          activeFilters = fallbackFilters;
          activeDiscoveryContext = createDoDiscoveryContext(fallbackSearchContext, query, fallbackFilters) ?? null;
          discoveryContext.current = activeDiscoveryContext ?? null;
          setFilters(fallbackFilters);
          setLocationLabel('Adelaide · Demo fallback');
          setProviderMessage(`${places.message ?? 'Live discovery is unavailable.'} Using Adelaide demo ideas instead.`);
        } else {
          candidates = [];
          setProviderMessage(places.message ?? ('message' in events ? events.message : undefined));
        }
      } else {
        const demoSearchContext = {
          mode: 'current',
          ...ADELAIDE_FALLBACK_LOCATION,
          label: 'Adelaide · Demo',
          timeZone: 'Australia/Adelaide',
          source: 'labelled_demo_fallback',
        } as const;
        const demoFilters: DiscoveryFilters = {
          ...activeFilters,
          location: { mode: 'current', label: 'Current location', timeZone: 'Australia/Adelaide' },
          ...(activeFilters.timeMode === 'FUTURE'
            ? {
                requestedDateTime: resolveZonedDateTime(
                  activeFilters.requestedLocalDate,
                  activeFilters.requestedLocalTime,
                  'Australia/Adelaide',
                ),
              }
            : {}),
        };
        activeFilters = demoFilters;
        activeDiscoveryContext = createDoDiscoveryContext(demoSearchContext, query, demoFilters) ?? null;
        discoveryContext.current = activeDiscoveryContext ?? null;
        setFilters(demoFilters);
        candidates = activeFilters.timeMode === 'NOW'
          ? filterWhatsOnNowCandidates(ADELAIDE_PLACES, discoveryNow)
          : ADELAIDE_PLACES;
        recordDiscoveryTrace(ADELAIDE_PLACES, candidates.length, 'HEALTHY');
        setLocationLabel('Adelaide · Demo');
        providerHealth.current = 'HEALTHY';
        setProviderMessage(undefined);
      }
      if (!activeDiscoveryContext) {
        setProviderMessage("We couldn't confirm this discovery context. Try again.");
        setStatus('provider-error');
        return;
      }
      candidatePool.current = candidates;
      candidatePoolKey.current = buildDiscoveryContextCacheKey({
        authIdentity: decisionAuthIdentity,
        context: activeDiscoveryContext,
        radiusKm: searchRadiusKm,
      });
    }

    if (!activeDiscoveryContext) {
      setProviderMessage("We couldn't confirm this discovery context. Try again.");
      setStatus('provider-error');
      return;
    }
    const recommendationContext = createRecommendationContext({
      discoveryContext: activeDiscoveryContext,
      maximumDistanceKm: searchRadiusKm,
      rejectedPlaceIds: effectiveRejections,
      recentRecommendations: [...recommendationHistory.current],
    });
    const sessionFields = mapDiscoveryContextToSessionFields(activeDiscoveryContext, searchRadiusKm);
    if (!recommendationContext || !sessionFields) {
      setProviderMessage("We couldn't safely prepare this recommendation. Try again.");
      setStatus('provider-error');
      return;
    }
    let session = persistenceSession.current;
    if (user && !session) {
      session = { id: createPersistenceId(), writable: true };
      persistenceSession.current = session;
      const capturedSession = session;
      const capturedDiscoveryContext = activeDiscoveryContext;
      enqueuePersistence(async () => {
        const result = await createRecommendationSession({
          id: capturedSession.id,
          latitude: capturedDiscoveryContext.searchCenter.latitude,
          longitude: capturedDiscoveryContext.searchCenter.longitude,
          ...sessionFields,
          spontaneityMode: CURRENT_RECOMMENDATION_BEHAVIOUR,
        });
        if (result.error || !result.authenticated) capturedSession.writable = false;
      });
    }

    decisionTimer.current = setTimeout(() => {
      if (authChanged()) return;
      const activeCandidates = candidates ?? [];
      const next = makeRecommendation(activeCandidates, recommendationContext);
      setRecommendation(next);
      setStatus(next
        ? 'result'
        : (candidates?.length ?? 0) === 0 && providerHealth.current !== 'HEALTHY'
          ? 'provider-error'
          : 'empty');
      if (next) {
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
        recommendationHistory.current = [
          ...recommendationHistory.current,
          createRecommendationHistoryEntry(next.place),
        ];
        if (__DEV__) console.info(`[SponSays discovery] source=${next.place.provider ?? 'mock'} providerPlaceId=${next.place.providerId ?? next.place.id} health=${providerHealth.current}`);
        if (__DEV__ && lastDiscoveryTrace.current) {
          console.info(`[SponSays discovery] ${JSON.stringify({
            ...lastDiscoveryTrace.current,
            selectedCandidateId: next.place.providerId ?? next.place.id,
          })}`);
        }
        const recommendationId = user ? createPersistenceId() : null;
        currentRecommendationId.current = recommendationId;
        const capturedSession = session;
        if (recommendationId && capturedSession) {
          const capturedRecommendationId = recommendationId;
          const persistence = enqueuePersistence(async () => {
            if (!capturedSession.writable) return;
            await persistShownRecommendation({
              id: capturedRecommendationId,
              sessionId: capturedSession.id,
              recommendation: next,
              rankPosition: effectiveRankPosition,
            });
          });
          trackRecommendationPersistence(capturedRecommendationId, persistence);
        }
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      }
    }, 450);
  };

  const rejectRecommendation = () => {
    if (!recommendation) return;
    const recommendationId = currentRecommendationId.current;
    if (user && recommendationId) {
      enqueuePersistence(() => markRecommendationRejected(recommendationId));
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

  const acceptRecommendation = () => {
    if (!recommendation) return;
    const recommendationId = currentRecommendationId.current;
    const activeContext = discoveryContext.current;
    const planned = buildPlannedExperience(
      recommendation,
      activeContext?.requestedDateTime ?? filters.requestedDateTime,
      recommendationId ?? undefined,
      activeContext?.timeZone ?? filters.location.timeZone,
    );
    const now = new Date().toISOString();
    cachePlannedExperience({ ...planned, ...(user ? { userId: user.id } : {}), createdAt: now, updatedAt: now });
    if (user) {
      enqueuePersistence(async () => {
        if (recommendationId) await markRecommendationAccepted(recommendationId);
        await createMyPlannedExperience(planned);
      });
    } else {
      void saveDemoPlannedExperience(planned);
    }
    const routeKey = recommendationId ?? `demo-${recommendation.place.id}`;
    cacheRecommendation(routeKey, recommendation);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    invalidateDiscoverySession();
    router.push({
      pathname: '/planned/[id]',
      params: {
        id: planned.id,
      },
    });
  };

  const resetSession = () => {
    if (decisionTimer.current) {
      clearTimeout(decisionTimer.current);
      decisionTimer.current = null;
    }
    setStatus('idle');
    setRecommendation(undefined);
    setRejectedIds([]);
    setReplacementCount(0);
    persistenceSession.current = null;
    currentRecommendationId.current = null;
    recommendationHistory.current = [];
    candidatePool.current = null;
    candidatePoolKey.current = null;
    discoveryContext.current = null;
    setProviderMessage(undefined);
    providerHealth.current = 'HEALTHY';
    setLocationLabel(getIdleDiscoveryLocationLabel(filters.location, Boolean(user)));
  };

  if (status !== 'idle') {
    return (
      <ScreenContainer contentStyle={styles.revealPage}>
        <View style={styles.revealHeader}>
          <BrandMark compact />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close recommendation"
            onPress={resetSession}
            style={styles.closeButton}
          >
            <Ionicons name="close" size={22} color={colors.charcoal} />
          </Pressable>
        </View>

        {providerMessage ? (
          <Text accessibilityLiveRegion="polite" style={styles.providerMessage}>{providerMessage}</Text>
        ) : null}

        {status === 'deciding' ? (
          <View style={styles.deciding} accessibilityLiveRegion="polite">
            <DecisionMark loading />
            <Text style={styles.decidingTitle}>SponSays is deciding…</Text>
            <Text style={styles.decidingCopy}>One good call. No shortlist.</Text>
          </View>
        ) : status === 'result' && recommendation ? (
          <View style={styles.resultContent}>
            <Text style={styles.resultEyebrow}>SPONSAYS SAYS…</Text>
            <Text style={styles.resultTitle}>This is the one.</Text>
            <RevealCard
              recommendation={recommendation}
              canReplace={replacementCount < MAX_REPLACEMENTS_PER_SESSION}
              onAccept={acceptRecommendation}
              onAdjust={resetSession}
              onReject={rejectRecommendation}
            />
            <Text style={styles.replacementText}>{replacementCopy(replacementCount)}</Text>
          </View>
        ) : (
          <View style={styles.messageCard}>
            <DecisionMark />
            <Text style={styles.messageTitle}>
              {status === 'limit'
                ? 'Let’s change the vibe.'
                : status === 'provider-error'
                  ? 'Live discovery needs another go.'
                  : filters.timeMode === 'NOW'
                    ? 'Nothing suitable is available right now.'
                    : 'Nothing fits all of that.'}
            </Text>
            <Text style={styles.messageCopy}>
              {status === 'limit'
                ? 'We’re clearly missing it. Change one thing and I’ll make another call.'
                : status === 'provider-error'
                  ? 'Try again in a moment or adjust the location.'
                  : 'Try a broader idea or relax one filter and I’ll make another call.'}
            </Text>
            <PrimaryButton label="ADJUST SEARCH" onPress={resetSession} />
          </View>
        )}
      </ScreenContainer>
    );
  }

  return (
    <>
      <ScreenContainer contentStyle={styles.page}>
        <View style={styles.header}>
          <BrandMark compact />
          <View style={styles.locationPill}>
            <Ionicons name="location-outline" size={14} color={colors.blueDark} />
            <Text style={styles.locationText}>{locationLabel}</Text>
          </View>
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
                placeholder="Surprise me..."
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

        <View style={styles.locationPreview}>
          <View style={styles.locationIcon}>
            <Ionicons name="navigate" size={18} color={colors.blueDark} />
          </View>
          <View style={styles.locationCopy}>
            <Text style={styles.locationTitle}>{filters.location.mode === 'destination' ? `Planning in ${filters.location.label.split(',')[0]}` : user ? 'Real places when live discovery is configured' : 'Adelaide demo ideas'}</Text>
            <Text style={styles.locationMeta}>{filters.location.mode === 'destination' ? `${filters.location.timeZone} · time interpreted locally` : user ? 'Location is requested only when you SponSay' : 'No account or location permission required'}</Text>
          </View>
          <Ionicons name="checkmark-circle" size={20} color={colors.blueDark} />
        </View>
      </ScreenContainer>
      <DiscoveryFilterModal
        filters={filters}
        visible={filtersVisible}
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
    </>
  );
}

function DecisionMark({ loading = false }: { loading?: boolean }) {
  return (
    <View style={styles.decisionMark}>
      <Text style={styles.markSpark}>✦</Text>
      {loading ? <ActivityIndicator color={colors.surface} style={styles.markLoader} /> : null}
    </View>
  );
}

function RevealCard({
  recommendation,
  canReplace,
  onAccept,
  onAdjust,
  onReject,
}: {
  recommendation: RecommendationResult;
  canReplace: boolean;
  onAccept: () => void;
  onAdjust: () => void;
  onReject: () => void;
}) {
  const { place } = recommendation;
  return (
    <View style={styles.revealCard}>
      <View>
        <ExperienceArtwork style={styles.cardArtwork} />
        <View style={styles.categoryPill}>
          <Text style={styles.categoryText}>{isEventCandidate(place) ? 'EVENT' : place.category ?? 'Place'}</Text>
        </View>
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardTitle}>{place.name}</Text>
        <CandidateSourceSummary candidate={place} compact showLocation />
        <View style={styles.metaRow}>
          <MetaItem icon="navigate-outline" value={formatDistance(place.distanceKm)} />
          <MetaItem icon="time-outline" value={formatCandidateTime(place)} />
          <MetaItem icon="wallet-outline" value={formatCandidatePrice(place)} />
        </View>
        <PrimaryButton
          label="I’M IN"
          onPress={onAccept}
          accessibilityHint="Accept this recommendation"
        />
        {canReplace ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Not this one"
            onPress={onReject}
            style={({ pressed }) => [styles.rejectButton, pressed && styles.rejectPressed]}
          >
            <Text style={styles.rejectText}>Not this one</Text>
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

function MetaItem({ icon, value }: { icon: keyof typeof Ionicons.glyphMap; value: string }) {
  return (
    <View style={styles.metaItem}>
      <Ionicons name={icon} size={iconSizes.compact} color={colors.blueDark} />
      <Text style={styles.metaText}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: spacing.md, paddingBottom: spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  locationPill: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.blueSoft,
  },
  locationText: { ...typography.caption, color: colors.blueDark, fontSize: 11 },
  hero: { gap: spacing.xs, marginTop: spacing.xl },
  heroTitle: { ...typography.display, color: colors.charcoal },
  heroCopy: { ...typography.body, color: colors.charcoalSoft },
  searchSection: {
    gap: spacing.sm,
    marginTop: spacing.xl,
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
    borderRadius: radius.md,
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
    borderRadius: radius.md,
    backgroundColor: colors.blueSoft,
  },
  filterPressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
  filterSummary: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xxs },
  filterSummaryText: { ...typography.caption, color: colors.charcoalSoft },
  actionSection: { gap: spacing.xs, marginTop: spacing.lg },
  actionNote: { ...typography.caption, color: colors.charcoalMuted, textAlign: 'center' },
  locationPreview: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
    padding: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.blueSoft,
  },
  locationIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationCopy: { flex: 1, gap: 2 },
  locationTitle: { ...typography.caption, color: colors.charcoal },
  locationMeta: { ...typography.caption, color: colors.charcoalMuted, fontSize: 10 },
  revealPage: { minHeight: '100%', paddingTop: spacing.md, paddingBottom: spacing.xl },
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
  decidingCopy: { ...typography.body, color: colors.charcoalSoft, marginTop: spacing.xs, textAlign: 'center' },
  decisionMark: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  markSpark: { color: colors.surface, fontSize: 28 },
  markLoader: { position: 'absolute', bottom: -32 },
  resultContent: { alignItems: 'center', paddingTop: spacing.lg },
  resultEyebrow: { ...typography.eyebrow, color: colors.blueDark },
  resultTitle: { ...typography.heading1, color: colors.charcoal, marginTop: spacing.xs, marginBottom: spacing.sm },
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
  cardArtwork: { height: 190 },
  categoryPill: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    backgroundColor: colors.blue,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  categoryText: { ...typography.eyebrow, color: colors.surface, fontSize: 11, lineHeight: 14 },
  cardContent: { padding: spacing.sm, gap: spacing.sm },
  cardTitle: { ...typography.recommendationTitle, color: colors.charcoal },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  metaItem: {
    minHeight: controlHeights.metadata,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.blueSoft,
  },
  metaText: { ...typography.caption, color: colors.charcoal },
  rejectButton: { minHeight: controlHeights.secondary, alignItems: 'center', justifyContent: 'center' },
  rejectPressed: { opacity: 0.65 },
  rejectText: { ...typography.bodyStrong, color: colors.charcoalSoft },
  replacementText: { ...typography.caption, color: colors.charcoalMuted, marginTop: spacing.md, textAlign: 'center' },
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
