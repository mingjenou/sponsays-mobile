import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import type { User } from '@supabase/supabase-js';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, BackHandler, Keyboard, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import { PrimaryButton } from '@/src/components/buttons/PrimaryButton';
import { CandidateSourceSummary } from '@/src/components/cards/CandidateSourceSummary';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { DateTimeWheelPicker } from '@/src/components/pickers/DateTimeWheelPicker';
import { useAuth } from '@/src/features/auth/useAuth';
import { DiscoveryFilterModal } from '@/src/features/discovery/DiscoveryFilterModal';
import {
  createCurrentLocationViewport,
  mapMarkerClass,
} from '@/src/features/discovery/aroundMeViewport';
import { acquireAroundMeViewport } from '@/src/features/discovery/aroundMeAcquisition';
import {
  findActivityCandidate,
  type ActivityCandidate,
} from '@/src/features/discovery/activityCandidate';
import type { DiscoveryContext } from '@/src/features/discovery/context';
import {
  captureFinalistIdentitySnapshot,
  createEnvironmentalFinalRecommendationValidator,
} from '@/src/features/discovery/finalValidation';
import type { EnvironmentalContext } from '@/src/features/discovery/environmentalContext';
import { multiSourceDiscoveryPipeline } from '@/src/features/discovery/multiSourcePipeline';
import { createAroundMeLocationRetryController } from '@/src/features/discovery/aroundMeLocationRetry';
import {
  aroundMeReducer,
  createAroundMeState,
} from '@/src/features/discovery/aroundMeController';
import { SPONSAYS_AROUND_ME_MAP_STYLE } from '@/src/features/discovery/aroundMeMapStyle';
import { acquireDiscoveryLocation, type DiscoveryLocation } from '@/src/features/discovery/locationService';
import { stageMapHomeDecision } from '@/src/features/discovery/mapHomeDecisionDraft';
import { createDefaultDiscoveryFilters } from '@/src/features/discovery/options';
import type { DiscoveryFilters } from '@/src/features/discovery/types';
import {
  createZonedDateOptions,
  getDeviceTimeZone,
  getNearestFutureSelection,
  isZonedSelectionBeforeNextSlot,
} from '@/src/features/discovery/zonedWhen';
import { createTimeOptions } from '@/src/features/discovery/when';
import { isTwentyFourHourPlace } from '@/src/features/discovery/placeAvailability';
import {
  buildAroundMePlannedExperience,
  createPlanningWheelSelection,
  selectPlanningDate,
  selectPlanningTime,
  type PlanningWheelSelection,
} from '@/src/features/planned/aroundMePlanning';
import { cachePlannedExperience } from '@/src/features/planned/plannedCache';
import { createMyPlannedExperience } from '@/src/features/planned/plannedService';
import {
  beginAroundMeAcceptance,
  type AroundMePersistenceState,
} from '@/src/features/planned/aroundMeAcceptance';
import { createPlannedExperienceId } from '@/src/features/planned/plannedLifecycle';
import { openDirections } from '@/src/features/places/placeLinks';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import { colors, controlHeights, radius, shadows, spacing, typography } from '@/src/theme';
import { GLOBAL_MVP_DISPLAY_LOCALE } from '@/src/features/platform/presentation';

const initialRegion: Region = { latitude: 0, longitude: 0, latitudeDelta: 90, longitudeDelta: 90 };
const MAP_DECISION_OFFSET = controlHeights.primary + spacing.xl;
const MAP_ATTRIBUTION_OFFSET = MAP_DECISION_OFFSET + 264 + spacing.xs;
const identityFor = (candidate: DiscoveryCandidate): string => `${candidate.provider}:${candidate.providerId}`;

const eventDateLabel = (candidate: DiscoveryCandidate): string | undefined => {
  if (!isEventCandidate(candidate)) return undefined;
  try {
    return new Intl.DateTimeFormat(GLOBAL_MVP_DISPLAY_LOCALE, {
      ...(candidate.timeZone ? { timeZone: candidate.timeZone } : {}),
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(candidate.startsAt));
  } catch { return undefined; }
};

export default function AroundMeScreen() {
  const { user } = useAuth();

  if (!user) return null;
  return <AroundMeContent key={user.id} user={user} />;
}

function AroundMeContent({ user }: { user: User }) {
  const authIdentity = user.id;
  const map = useRef<MapView>(null);
  const markerRefs = useRef(new Map<string, InstanceType<typeof Marker>>());
  const saveInFlight = useRef(false);
  const planningPlanId = useRef<string | undefined>(undefined);
  const authGeneration = useRef(0);
  const activeAuthIdentity = useRef<string | null>(authIdentity);
  const loadGeneration = useRef(0);
  const finalistValidationInFlight = useRef(false);
  const selectedCandidateIdentity = useRef<string | undefined>(undefined);
  const mapFinalistEvidence = useRef<{
    context: DiscoveryContext;
    candidates: readonly ActivityCandidate[];
    decisionInstantIso: string;
    environmentalContext?: EnvironmentalContext;
  } | undefined>(undefined);
  const locationRetry = useRef(createAroundMeLocationRetryController(acquireDiscoveryLocation));
  const selectedMarkerCenter = useRef<{ latitude: number; longitude: number } | undefined>(undefined);
  const [deviceTimeZone] = useState(() => getDeviceTimeZone());
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<DiscoveryFilters>(() => createDefaultDiscoveryFilters());
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [mapState, dispatchMap] = useReducer(
    aroundMeReducer,
    createAroundMeState(initialRegion, deviceTimeZone),
  );
  const [planningCandidate, setPlanningCandidate] = useState<DiscoveryCandidate>();
  const [planningSelection, setPlanningSelection] = useState<PlanningWheelSelection>(() => createPlanningWheelSelection(getDeviceTimeZone()));
  const [planningTimeZone, setPlanningTimeZone] = useState(() => getDeviceTimeZone());
  const [planningAnchor, setPlanningAnchor] = useState(() => new Date());
  const [planningMessage, setPlanningMessage] = useState<string>();
  const [plannedConfirmation, setPlannedConfirmation] = useState<{
    id: string;
    name: string;
    persistence: AroundMePersistenceState | 'saving-to-account';
  }>();
  const [savingPlan, setSavingPlan] = useState(false);
  const initialMarkerRenderLogged = useRef(false);

  useEffect(() => () => {
    authGeneration.current += 1;
    loadGeneration.current += 1;
    activeAuthIdentity.current = null;
    mapFinalistEvidence.current = undefined;
  }, []);

  const suppressNativeMarkerSelection = useCallback((candidateId?: string) => {
    if (Platform.OS !== 'ios') return;

    const hideNativeSelection = () => {
      if (candidateId) {
        markerRefs.current.get(candidateId)?.hideCallout();
        return;
      }
      markerRefs.current.forEach((marker) => marker.hideCallout());
    };

    hideNativeSelection();
    requestAnimationFrame(hideNativeSelection);
  }, []);

  const selectMarker = useCallback((
    candidateId?: string,
    coordinate?: { latitude: number; longitude: number },
  ) => {
    suppressNativeMarkerSelection();
    selectedCandidateIdentity.current = candidateId;
    dispatchMap({ type: 'select-candidate', candidateId });
    if (!candidateId || !coordinate || !map.current) {
      selectedMarkerCenter.current = undefined;
      return;
    }
    selectedMarkerCenter.current = coordinate;
    map.current.animateToRegion({
      ...mapState.viewport,
      ...coordinate,
    }, 350);
  }, [mapState.viewport, suppressNativeMarkerSelection]);

  const launchDecision = (nextFilters: DiscoveryFilters = filters) => {
    Keyboard.dismiss();
    setFilters(nextFilters);
    setFiltersVisible(false);
    const mapDecisionId = stageMapHomeDecision(query, nextFilters);
    router.push({
      pathname: '/decision',
      params: { mapDecisionId },
    });
  };

  const loadViewport = async (
    viewport: Region,
    requestedLocation: DiscoveryLocation,
    phase: 'initial' | 'refresh',
    authToken = authGeneration.current,
  ) => {
    const requestId = loadGeneration.current + 1;
    loadGeneration.current = requestId;
    const requestIsStale = () => authToken !== authGeneration.current ||
      requestId !== loadGeneration.current;
    dispatchMap({ type: 'load-started', phase });
    const acquisition = await acquireAroundMeViewport({
      viewport,
      physicalLocation: requestedLocation,
      deviceTimeZone,
      isCancelled: requestIsStale,
    });
    if (requestIsStale()) return;
    if (__DEV__) {
      console.info(`[SponSays discovery] ${JSON.stringify(acquisition.diagnostics)}`);
    }
    if (acquisition.candidates.length) {
      mapFinalistEvidence.current = acquisition.discoveryContext && acquisition.decisionInstantIso
        ? {
            context: acquisition.discoveryContext,
            candidates: acquisition.canonicalCandidates,
            decisionInstantIso: acquisition.decisionInstantIso,
            ...(acquisition.environmentalContext
              ? { environmentalContext: acquisition.environmentalContext }
              : {}),
          }
        : undefined;
      dispatchMap({
        type: 'load-committed',
        viewport,
        candidates: [...acquisition.candidates],
        timeZone: acquisition.timeZone,
      });
    } else if (acquisition.providerHealth === 'HEALTHY') {
      mapFinalistEvidence.current = undefined;
      dispatchMap({
        type: 'load-committed',
        viewport,
        candidates: [],
        timeZone: acquisition.timeZone,
        message: 'No open places or current events were found in this map area. Move the map and refresh.',
      });
    } else {
      dispatchMap({
        type: 'load-failed',
        message: acquisition.providerMessages[0] ?? "Live discovery couldn't load this area. Try again.",
      });
    }
  };

  const retryPhysicalLocation = async (
    token = authGeneration.current,
    retryAfterBusy = false,
    mode: 'initial' | 'focused-refresh' = 'initial',
  ) => {
    const status = await locationRetry.current.retry({
      isCurrent: () => token === authGeneration.current,
      onStarted: () => {
        dispatchMap(mode === 'initial'
          ? { type: 'location-acquisition-started' }
          : { type: 'load-started', phase: 'refresh' });
      },
      onFailure: (failure) => dispatchMap({
        type: 'load-failed',
        message: failure === 'permission-denied'
          ? 'Location permission is off. Enable it, then try again.'
          : "We couldn't get your current location. Try again.",
      }),
      onSuccess: async (nextLocation) => {
        if (token !== authGeneration.current) return;
        const nextRegion = createCurrentLocationViewport(
          nextLocation.latitude,
          nextLocation.longitude,
        );
        dispatchMap({ type: 'location-resolved', viewport: nextRegion, location: nextLocation });
        if (mode === 'focused-refresh') map.current?.animateToRegion(nextRegion, 350);
        return loadViewport(
          nextRegion,
          nextLocation,
          mode === 'initial' ? 'initial' : 'refresh',
          token,
        );
      },
    });
    if (status === 'busy' && retryAfterBusy) {
      await locationRetry.current.waitUntilIdle();
      if (token === authGeneration.current) await retryPhysicalLocation(token, true, mode);
    }
  };

  useEffect(() => {
    authGeneration.current += 1;
    loadGeneration.current += 1;
    activeAuthIdentity.current = authIdentity;
    mapFinalistEvidence.current = undefined;
    selectedCandidateIdentity.current = undefined;
    const token = authGeneration.current;

    dispatchMap({ type: 'reset-live', viewport: initialRegion, timeZone: deviceTimeZone });
    void retryPhysicalLocation(token, true);
  // Identity changes create one new map session. The initial map callback cannot invalidate its load token.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authIdentity]);

  const selected = useMemo(
    () => mapState.candidates.find((candidate) => identityFor(candidate) === mapState.selectedCandidateId),
    [mapState.candidates, mapState.selectedCandidateId],
  );

  useEffect(() => {
    if (!__DEV__ || mapState.candidates.length === 0) return;
    const initialMarkerRenderComplete = initialMarkerRenderLogged.current || mapState.candidates.length > 0;
    initialMarkerRenderLogged.current = initialMarkerRenderComplete;
    console.info(`[SponSays map marker lifecycle] ${JSON.stringify({
      aroundMeCandidateCount: mapState.candidates.length,
      markerComponentCount: mapState.candidates.length,
      nativePins: true,
      initialMarkerRenderComplete,
      selectedMarkerId: mapState.selectedCandidateId,
      selected24HourCandidateCount: selected && mapState.timeZone && !isEventCandidate(selected) &&
        isTwentyFourHourPlace(selected, new Date().toISOString(), mapState.timeZone) ? 1 : 0,
    })}`);
  }, [mapState.candidates, mapState.selectedCandidateId, mapState.timeZone, selected]);

  const onRegionSettled = (next: Region) => {
    const centeredMarker = selectedMarkerCenter.current;
    const settledOnSelection = Boolean(centeredMarker &&
      Math.abs(next.latitude - centeredMarker.latitude) < 0.0005 &&
      Math.abs(next.longitude - centeredMarker.longitude) < 0.0005);
    selectedMarkerCenter.current = undefined;
    dispatchMap({ type: 'viewport-settled', viewport: next, live: !settledOnSelection });
  };

  const refreshCurrentViewport = () => {
    if (mapState.loadStatus === 'initial-loading' || mapState.loadStatus === 'refreshing') return;
    const token = authGeneration.current;
    if (!mapState.location) {
      void retryPhysicalLocation(token);
      return;
    }
    void loadViewport(mapState.viewport, mapState.location, 'refresh', token).catch(() => {
      if (token === authGeneration.current) dispatchMap({ type: 'load-failed' });
    });
  };

  const reloadCurrentLocation = () => {
    Keyboard.dismiss();
    const token = authGeneration.current;
    void retryPhysicalLocation(token, false, 'focused-refresh');
  };

  const planningDateOptions = useMemo(
    () => createZonedDateOptions(planningTimeZone, planningAnchor),
    [planningAnchor, planningTimeZone],
  );
  const planningTimeOptions = useMemo(() => createTimeOptions(), []);
  const earliestPlanningDate = getNearestFutureSelection(planningTimeZone, planningAnchor).dateKey;
  const disabledPlanningDateKeys = useMemo(() => new Set(
    planningDateOptions.filter((option) => option.dateKey < earliestPlanningDate).map((option) => option.dateKey),
  ), [earliestPlanningDate, planningDateOptions]);
  const disabledPlanningTimeKeys = useMemo(() => new Set(
    planningTimeOptions
      .filter((option) => isZonedSelectionBeforeNextSlot(planningSelection.dateKey, option.timeKey, planningTimeZone, planningAnchor))
      .map((option) => option.timeKey),
  ), [planningAnchor, planningSelection.dateKey, planningTimeOptions, planningTimeZone]);

  const closePlanning = () => {
    if (savingPlan) return;
    setPlanningCandidate(undefined);
    setPlanningMessage(undefined);
    planningPlanId.current = undefined;
  };

  const savePlan = (candidate: DiscoveryCandidate) => {
    if (saveInFlight.current) return;
    saveInFlight.current = true;
    setSavingPlan(true);
    setPlanningMessage(undefined);
    const planId = planningPlanId.current ?? createPlannedExperienceId();
    planningPlanId.current = planId;
    const plan = buildAroundMePlannedExperience(candidate, planningSelection, planningTimeZone, planId);
    try {
      const acceptedUserId = user.id;
      const acceptance = beginAroundMeAcceptance(plan, acceptedUserId, {
        cache: cachePlannedExperience,
        saveAuthenticated: createMyPlannedExperience,
      });
      setPlanningCandidate(undefined);
      setPlannedConfirmation({
        id: acceptance.acceptedPlan.id,
        name: acceptance.acceptedPlan.placeName,
        persistence: 'saving-to-account',
      });
      planningPlanId.current = undefined;
      void acceptance.persistence.then((persistence) => {
        if ((acceptedUserId ?? null) !== (activeAuthIdentity.current ?? null)) return;
        setPlannedConfirmation((current) => current?.id === acceptance.acceptedPlan.id
          ? { ...current, persistence }
          : current);
      });
    } catch {
      setPlanningMessage("We couldn't prepare this plan. Try again.");
    } finally {
      saveInFlight.current = false;
      setSavingPlan(false);
    }
  };

  const planSelected = async () => {
    if (!selected || finalistValidationInFlight.current) return;
    const selectedIdentity = identityFor(selected);
    const authToken = authGeneration.current;
    const loadToken = loadGeneration.current;
    const evidence = mapFinalistEvidence.current;
    const canonical = evidence
      ? findActivityCandidate(evidence.candidates, selected)
      : undefined;
    const expected = canonical ? captureFinalistIdentitySnapshot(canonical) : undefined;
    if (!canonical || !expected?.valid || !evidence) {
      dispatchMap({ type: 'set-message', message: "We couldn't safely verify this place. Refresh this area and try again." });
      return;
    }
    finalistValidationInFlight.current = true;
    let validation: { readonly valid: boolean };
    try {
      validation = await multiSourceDiscoveryPipeline.finalValidate(
        canonical,
        evidence.context,
        createEnvironmentalFinalRecommendationValidator(evidence.environmentalContext),
        expected.snapshot,
        new Date(evidence.decisionInstantIso),
      );
    } catch {
      if (authToken === authGeneration.current && loadToken === loadGeneration.current &&
        activeAuthIdentity.current === authIdentity && selectedCandidateIdentity.current === selectedIdentity) {
        dispatchMap({ type: 'set-message', message: "We couldn't verify this place. Refresh this area and try again." });
      }
      return;
    } finally {
      finalistValidationInFlight.current = false;
    }
    if (authToken !== authGeneration.current || loadToken !== loadGeneration.current ||
      activeAuthIdentity.current !== authIdentity || selectedCandidateIdentity.current !== selectedIdentity) return;
    if (!validation.valid) {
      dispatchMap({ type: 'set-message', message: "That place is no longer available to plan. Refresh this area and try again." });
      return;
    }
    const nextTimeZone = isEventCandidate(selected) && selected.timeZone
      ? selected.timeZone
      : mapState.timeZone;
    if (!nextTimeZone) {
      dispatchMap({ type: 'set-message', message: "Couldn't confirm the map's local time. Try this area again." });
      return;
    }
    const now = new Date();
    setPlanningAnchor(now);
    setPlanningTimeZone(nextTimeZone);
    setPlanningSelection(createPlanningWheelSelection(nextTimeZone, now));
    setPlanningMessage(undefined);
    setPlannedConfirmation(undefined);
    planningPlanId.current = createPlannedExperienceId();
    setPlanningCandidate(selected);
  };

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (planningCandidate) {
          if (!savingPlan) {
            setPlanningCandidate(undefined);
            setPlanningMessage(undefined);
            planningPlanId.current = undefined;
          }
          return true;
        }
        if (selected) {
          selectMarker(undefined);
          return true;
        }
        return false;
      });
      return () => subscription.remove();
    }, [planningCandidate, savingPlan, selectMarker, selected]),
  );

  const planningIsEvent = planningCandidate ? isEventCandidate(planningCandidate) : false;
  const mapLoading = mapState.loadStatus === 'initial-loading' || mapState.loadStatus === 'refreshing';
  const refreshFailed = mapState.loadStatus === 'retry';
  const retryNeedsLocation = refreshFailed && !mapState.location;
  const plannedPersistenceCopy = plannedConfirmation?.persistence === 'saved-to-account'
    ? 'Saved to your account.'
    : plannedConfirmation?.persistence === 'saving-to-account'
      ? 'Available locally. Saving to your account…'
      : 'Available locally. Not synced to your account.';

  return (
    <ScreenContainer keyboardAware scroll={false} contentStyle={styles.page}>
      <View style={styles.homeHeader}>
        <View style={styles.exploreHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            onPress={() => router.push('/(tabs)/me')}
            style={[styles.headerIconButton, styles.profileButton]}
          >
            <Ionicons name="person" size={21} color={colors.charcoal} />
          </Pressable>
          <Text style={styles.title}>Explore Nearby</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open filters"
            onPress={() => setFiltersVisible(true)}
            style={styles.headerIconButton}
          >
            <Ionicons name="options-outline" size={22} color={colors.charcoal} />
          </Pressable>
        </View>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={19} color={colors.charcoalMuted} />
          <TextInput
            accessibilityLabel="What feels good right now?"
            autoCapitalize="sentences"
            enterKeyHint="go"
            onChangeText={setQuery}
            onSubmitEditing={() => launchDecision()}
            placeholder="What feels good right now?"
            placeholderTextColor={colors.charcoalMuted}
            returnKeyType="go"
            style={styles.searchInput}
            value={query}
          />
          <Ionicons name="navigate" size={18} color={colors.blueDark} />
        </View>
      </View>

      <View style={styles.mapStage}>
        {mapState.location ? (
          <MapView
            ref={map}
            style={styles.map}
            customMapStyle={Platform.OS === 'android' ? SPONSAYS_AROUND_ME_MAP_STYLE : undefined}
            initialRegion={mapState.viewport}
            mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
            showsBuildings={false}
            showsIndoors={false}
            showsPointsOfInterests={false}
            showsTraffic={false}
            showsUserLocation={mapState.location.source === 'device'}
            showsMyLocationButton={false}
            onPress={(event) => {
              if (event.nativeEvent.action !== 'marker-press') {
                Keyboard.dismiss();
                selectMarker();
              }
            }}
            onRegionChangeComplete={onRegionSettled}
          >
            {mapState.candidates.map((candidate) => {
              const identity = identityFor(candidate);
              const markerClass = mapMarkerClass(candidate);
              return (
              <Marker
                key={identity}
                ref={(marker) => {
                  if (marker) markerRefs.current.set(identity, marker);
                  else markerRefs.current.delete(identity);
                }}
                coordinate={{ latitude: candidate.latitude, longitude: candidate.longitude }}
                pinColor={mapState.selectedCandidateId === identity ? colors.coral : colors.blue}
                accessibilityLabel={`${markerClass}: ${candidate.name}`}
                onSelect={() => suppressNativeMarkerSelection(identity)}
                onPress={() => selectMarker(identity, {
                  latitude: candidate.latitude,
                  longitude: candidate.longitude,
                })}
              />
              );
            })}
          </MapView>
        ) : (
          <View accessibilityLabel="Waiting for current location" style={[styles.map, styles.mapPlaceholder]} />
        )}

        {mapState.searchAreaDirty || refreshFailed ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={retryNeedsLocation ? 'Retry current location' : refreshFailed ? 'Retry refreshing this map area' : 'Refresh this map area'}
            disabled={mapLoading}
            onPress={refreshCurrentViewport}
            style={[styles.searchAreaButton, refreshFailed && styles.searchAreaButtonRetry]}
          >
            {mapLoading
              ? <ActivityIndicator size="small" color={colors.blueDark} />
              : <Ionicons name="refresh" size={20} color={refreshFailed ? colors.coralText : colors.blueDark} />}
            <Text style={[styles.searchAreaButtonText, refreshFailed && styles.searchAreaButtonTextRetry]}>
              {mapLoading ? 'Refreshing area…' : refreshFailed ? 'Try this area again' : 'Refresh this area'}
            </Text>
          </Pressable>
        ) : null}

        {!mapLoading && mapState.location ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Update current location and reload nearby results"
            onPress={reloadCurrentLocation}
            style={[styles.mapControl, selected && styles.mapControlWithPreview]}
          >
            <Ionicons name="locate" size={21} color={colors.charcoal} />
          </Pressable>
        ) : null}

        {mapState.loadStatus === 'initial-loading' && !mapState.location && mapState.candidates.length === 0 ? (
          <View pointerEvents="none" style={styles.loadingPanel} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.blueDark} />
            <Text style={styles.loadingTitle}>Finding your current area…</Text>
            <Text style={styles.loadingCopy}>Then we’ll load open places and current events from live providers.</Text>
          </View>
        ) : null}

        {plannedConfirmation ? (
          <View style={styles.confirmationBar}>
            <View style={styles.confirmationCopy}>
              <Text accessibilityLiveRegion="polite" style={styles.confirmationTitle}>You’re going.</Text>
              <Text numberOfLines={1} style={styles.confirmationName}>{plannedConfirmation.name}</Text>
              <Text accessibilityLiveRegion="polite" style={styles.confirmationPersistence}>{plannedPersistenceCopy}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View accepted plan"
              onPress={() => router.push({ pathname: '/planned/[id]', params: { id: plannedConfirmation.id } })}
              style={styles.viewPlannedButton}
            >
              <Text style={styles.viewPlannedText}>View Planned</Text>
            </Pressable>
          </View>
        ) : mapState.message ? (
          <View style={[styles.messageBar, (mapState.searchAreaDirty || refreshFailed) && styles.messageBarBelowRefresh]}>
            <Text accessibilityLiveRegion="polite" style={styles.message}>{mapState.message}</Text>
          </View>
        ) : null}

        {mapState.candidates.some(isEventCandidate) ? (
          <View style={styles.attributionRow}>
            <Text style={styles.attribution}>Events · Ticketmaster</Text>
          </View>
        ) : null}

        <View style={styles.decisionAction}>
          <PrimaryButton
            accessibilityHint="Ask SponSays to choose one live result using this search and these filters"
            label="SponSays"
            onPress={() => launchDecision()}
          />
        </View>

        {selected ? (
          <View style={styles.preview}>
            <View style={styles.previewHeading}>
              <View accessibilityLabel="Selected SponSays pin" style={styles.selectedIndicator} />
              <View style={styles.previewCopy}>
                <Text numberOfLines={1} style={styles.previewName}>{selected.name}</Text>
                <Text style={styles.previewMeta}>
                  {mapMarkerClass(selected).toUpperCase()}
                  {selected.category ? ` · ${selected.category}` : ''}
                  {selected.distanceKm === undefined ? '' : ` · ${selected.distanceKm} km`}
                </Text>
                {eventDateLabel(selected) ? <Text style={styles.eventTime}>{eventDateLabel(selected)}</Text> : null}
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close preview" onPress={() => selectMarker(undefined)} style={styles.close}>
                <Ionicons name="close" size={20} color={colors.charcoalSoft} />
              </Pressable>
            </View>
            <CandidateSourceSummary candidate={selected} compact descriptionNumberOfLines={1} />
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" onPress={() => void openDirections(selected)} style={styles.secondaryAction}>
                <Ionicons name="navigate-outline" size={17} color={colors.blueDark} />
                <Text style={styles.secondaryActionText}>Get Directions</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={savingPlan} onPress={() => void planSelected()} style={styles.planAction}>
                {savingPlan ? <ActivityIndicator size="small" color={colors.surface} /> : <Text style={styles.planActionText}>I’M IN</Text>}
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>

      <Modal visible={Boolean(planningCandidate)} transparent animationType="fade" onRequestClose={closePlanning}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEyebrow}>PLAN A TIME</Text>
            <Text style={styles.modalTitle}>{planningIsEvent ? 'Confirm this event' : 'When should this happen?'}</Text>
            <Text style={styles.modalCopy}>
              {planningIsEvent
                ? `${planningCandidate?.name} uses its verified event time.`
                : `Choose a date and time for ${planningCandidate?.name}. Current opening status does not confirm future hours.`}
            </Text>
            {planningCandidate && isEventCandidate(planningCandidate) ? (
              <View style={styles.eventSchedule}>
                <Ionicons name="calendar-outline" size={20} color={colors.coralText} />
                <Text style={styles.eventScheduleText}>{eventDateLabel(planningCandidate)}</Text>
              </View>
            ) : (
              <DateTimeWheelPicker
                dateOptions={planningDateOptions}
                disabledDateKeys={disabledPlanningDateKeys}
                disabledTimeKeys={disabledPlanningTimeKeys}
                onDateChange={(dateKey) => setPlanningSelection((current) => selectPlanningDate(current, dateKey, planningTimeZone))}
                onTimeChange={(timeKey) => setPlanningSelection((current) => selectPlanningTime(current, timeKey, planningTimeZone))}
                selectedDateKey={planningSelection.dateKey}
                selectedTimeKey={planningSelection.timeKey}
                timeOptions={planningTimeOptions}
              />
            )}
            {planningMessage ? <Text accessibilityLiveRegion="polite" style={styles.planningMessage}>{planningMessage}</Text> : null}
            <Text style={styles.persistenceNote}>This will save to your private Planned list.</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Plan this experience" disabled={savingPlan} onPress={() => planningCandidate && void savePlan(planningCandidate)} style={[styles.confirmPlanButton, savingPlan && styles.disabled]}>
              {savingPlan ? <ActivityIndicator size="small" color={colors.surface} /> : <Text style={styles.confirmPlanText}>PLAN THIS</Text>}
            </Pressable>
            <Pressable accessibilityRole="button" disabled={savingPlan} onPress={closePlanning} style={styles.cancelButton}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      {filtersVisible ? (
        <DiscoveryFilterModal
          applyLabel="SponSays"
          filters={filters}
          presentation="map-overlay"
          visible
          onApply={launchDecision}
          onClose={() => setFiltersVisible(false)}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  homeHeader: { zIndex: 2, gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.xs, backgroundColor: colors.cream },
  mapStage: { flex: 1, overflow: 'hidden', backgroundColor: colors.creamDeep },
  map: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  mapPlaceholder: { backgroundColor: colors.creamDeep },
  exploreHeader: { minHeight: controlHeights.icon, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  headerIconButton: { width: controlHeights.icon, height: controlHeights.icon, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...shadows.card },
  profileButton: { backgroundColor: colors.mistSoft },
  title: { ...typography.heading2, color: colors.charcoal, textAlign: 'center' },
  searchBar: { zIndex: 3, minHeight: controlHeights.input, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: -spacing.lg, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...shadows.card },
  searchInput: { ...typography.body, flex: 1, color: colors.charcoal, paddingVertical: 0 },
  searchAreaButton: { position: 'absolute', top: spacing.xl, alignSelf: 'center', minHeight: controlHeights.compact, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.blue, backgroundColor: colors.mapOverlaySurface, ...shadows.card },
  searchAreaButtonRetry: { borderColor: colors.coral },
  searchAreaButtonText: { ...typography.caption, color: colors.blueDark },
  searchAreaButtonTextRetry: { color: colors.coralText },
  mapControl: { position: 'absolute', right: spacing.md, bottom: MAP_DECISION_OFFSET + spacing.sm, width: controlHeights.icon, height: controlHeights.icon, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.mapOverlaySurface, borderWidth: 1, borderColor: colors.border, ...shadows.card },
  mapControlWithPreview: { bottom: MAP_ATTRIBUTION_OFFSET },
  loadingPanel: { position: 'absolute', top: '38%', left: spacing.xl, right: spacing.xl, alignItems: 'center', gap: spacing.xs, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.mapOverlayCream, ...shadows.card },
  loadingTitle: { ...typography.bodyStrong, color: colors.charcoal, textAlign: 'center' },
  loadingCopy: { ...typography.caption, color: colors.charcoalSoft, textAlign: 'center' },
  messageBar: { position: 'absolute', top: spacing.sm, left: spacing.sm, right: spacing.sm, minHeight: controlHeights.icon, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingLeft: spacing.md, paddingRight: spacing.xs, borderRadius: radius.md, backgroundColor: colors.mapOverlayCream, ...shadows.card },
  messageBarBelowRefresh: { top: spacing.giant + spacing.sm },
  message: { ...typography.caption, color: colors.charcoalSoft, flex: 1 },
  confirmationBar: { position: 'absolute', top: spacing.sm, left: spacing.sm, right: spacing.sm, minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.mapOverlayCream, ...shadows.card },
  confirmationCopy: { flex: 1 },
  confirmationTitle: { ...typography.bodyStrong, color: colors.charcoal },
  confirmationName: { ...typography.caption, color: colors.charcoalSoft },
  confirmationPersistence: { ...typography.caption, color: colors.charcoalMuted },
  viewPlannedButton: { minHeight: controlHeights.icon, justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.blue },
  viewPlannedText: { ...typography.caption, color: colors.surface },
  attributionRow: { position: 'absolute', right: spacing.sm, bottom: MAP_ATTRIBUTION_OFFSET, alignItems: 'flex-end', gap: 2, padding: spacing.xxs, borderRadius: radius.sm, backgroundColor: colors.mapOverlaySurface },
  attribution: { ...typography.caption, color: colors.charcoalSoft, fontSize: 9 },
  decisionAction: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.sm },
  preview: { position: 'absolute', left: spacing.sm, right: spacing.sm, bottom: MAP_DECISION_OFFSET, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.lg, backgroundColor: colors.mapOverlaySurface, borderWidth: 2, borderColor: colors.coral, ...shadows.card },
  previewHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  selectedIndicator: { width: 9, height: 9, marginTop: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.coral },
  previewCopy: { flex: 1 },
  previewName: { ...typography.bodyStrong, color: colors.charcoal },
  previewMeta: { ...typography.caption, color: colors.blueDark, marginTop: spacing.xxs },
  eventTime: { ...typography.bodyStrong, color: colors.coralText, marginTop: spacing.xxs },
  close: { width: controlHeights.icon, height: controlHeights.icon, marginTop: -spacing.xs, marginRight: -spacing.xs, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xs },
  secondaryAction: { flex: 1, minHeight: controlHeights.secondary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  secondaryActionText: { ...typography.caption, color: colors.blueDark },
  planAction: { minWidth: 94, minHeight: controlHeights.secondary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.coral },
  planActionText: { ...typography.button, color: colors.surface, fontSize: 14 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', padding: spacing.lg, backgroundColor: colors.modalBackdrop },
  modalCard: { padding: spacing.xl, borderRadius: radius.xl, backgroundColor: colors.surface, ...shadows.card },
  modalEyebrow: { ...typography.caption, color: colors.coralText, letterSpacing: 1 },
  modalTitle: { ...typography.heading2, color: colors.charcoal, marginTop: spacing.xs },
  modalCopy: { ...typography.body, color: colors.charcoalSoft, marginTop: spacing.xs, marginBottom: spacing.md },
  eventSchedule: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.creamDeep, borderWidth: 1, borderColor: colors.coral },
  eventScheduleText: { ...typography.bodyStrong, flex: 1, color: colors.charcoal },
  planningMessage: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
  persistenceNote: { ...typography.caption, color: colors.charcoalMuted, marginTop: spacing.sm, textAlign: 'center' },
  confirmPlanButton: { minHeight: controlHeights.primary, alignItems: 'center', justifyContent: 'center', marginTop: spacing.md, borderRadius: radius.pill, backgroundColor: colors.coral },
  confirmPlanText: { ...typography.button, color: colors.surface },
  disabled: { opacity: 0.6 },
  cancelButton: { minHeight: controlHeights.secondary, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  cancelText: { ...typography.bodyStrong, color: colors.charcoalSoft },
});
