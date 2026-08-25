import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE, type Region } from 'react-native-maps';
import { CandidateSourceSummary } from '@/src/components/cards/CandidateSourceSummary';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { DateTimeWheelPicker } from '@/src/components/pickers/DateTimeWheelPicker';
import { BrandMark } from '@/src/components/typography/BrandMark';
import { useAuth } from '@/src/features/auth/useAuth';
import {
  AROUND_ME_EVENT_HORIZON_MINUTES,
  createAroundMeOpportunityDiagnostics,
  mapMarkerClass,
  MAX_AROUND_ME_VISIBLE_CANDIDATES,
  toNearbyViewportRequest,
} from '@/src/features/discovery/aroundMeViewport';
import {
  aroundMeReducer,
  createAroundMeState,
} from '@/src/features/discovery/aroundMeController';
import { SPONSAYS_AROUND_ME_MAP_STYLE } from '@/src/features/discovery/aroundMeMapStyle';
import { createMapViewportDiscoveryContext } from '@/src/features/discovery/context';
import { googleMapsIntelligenceProvider } from '@/src/features/discovery/mapIntelligence';
import { ticketmasterEventIntelligenceProvider } from '@/src/features/discovery/eventIntelligence';
import { ADELAIDE_DEMO_LOCATION, getDiscoveryLocation, type DiscoveryLocation } from '@/src/features/discovery/locationService';
import { getAroundMeProviderMode } from '@/src/features/discovery/nearbyPlaces';
import {
  createMapViewportSearchContext,
  selectMapViewportTimeZone,
} from '@/src/features/discovery/destination';
import { distanceInKm } from '@/src/features/discovery/googlePlaces';
import {
  createZonedDateOptions,
  getDeviceTimeZone,
  getNearestFutureSelection,
  isZonedSelectionBeforeNextSlot,
} from '@/src/features/discovery/zonedWhen';
import { createTimeOptions } from '@/src/features/discovery/when';
import { resolveLocationTimeZone } from '@/src/features/discovery/destinationService';
import { isTwentyFourHourPlace } from '@/src/features/discovery/placeAvailability';
import {
  buildEligibleCandidatePool,
  createEligibilityContextFromDiscovery,
} from '@/src/features/recommendations/eligibility';
import {
  createWhatsOnNowTrace,
  DEFAULT_WHATS_ON_NOW_CONTROLS,
} from '@/src/features/discovery/whatsOnNow';
import {
  buildAroundMePlannedExperience,
  createPlanningWheelSelection,
  selectPlanningDate,
  selectPlanningTime,
  type PlanningWheelSelection,
} from '@/src/features/planned/aroundMePlanning';
import { cachePlannedExperience, saveDemoPlannedExperience } from '@/src/features/planned/plannedCache';
import { createMyPlannedExperience } from '@/src/features/planned/plannedService';
import type { PlannedExperience } from '@/src/features/planned/types';
import { createPlannedExperienceId } from '@/src/features/planned/plannedLifecycle';
import { openDirections } from '@/src/features/places/placeLinks';
import { ADELAIDE_PLACES } from '@/src/mocks/places';
import { isEventCandidate, type DiscoveryCandidate } from '@/src/types/place';
import { colors, controlHeights, radius, shadows, spacing, typography } from '@/src/theme';

const initialRegion: Region = { latitude: 0, longitude: 0, latitudeDelta: 90, longitudeDelta: 90 };
const demoRegion: Region = { ...ADELAIDE_DEMO_LOCATION, latitudeDelta: 0.11, longitudeDelta: 0.11 };
const identityFor = (candidate: DiscoveryCandidate): string => `${candidate.provider}:${candidate.providerId}`;

const demoCandidates = ADELAIDE_PLACES.map((candidate) => ({
  ...candidate,
  kind: /food|drink|market/i.test(`${candidate.category} ${candidate.tags.join(' ')}`) ? 'PLACE' as const : 'ACTIVITY' as const,
  sourceName: 'SponSays Adelaide Demo',
  sourceType: 'demo' as const,
}));

const eventDateLabel = (candidate: DiscoveryCandidate): string | undefined => {
  if (!isEventCandidate(candidate)) return undefined;
  try {
    return new Intl.DateTimeFormat('en-AU', {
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
  const authIdentity = user?.id ?? null;
  const map = useRef<MapView>(null);
  const saveInFlight = useRef(false);
  const planningPlanId = useRef<string | undefined>(undefined);
  const authGeneration = useRef(0);
  const loadGeneration = useRef(0);
  const deviceTimeZone = useRef(getDeviceTimeZone());
  const [mapState, dispatchMap] = useReducer(
    aroundMeReducer,
    createAroundMeState(initialRegion, deviceTimeZone.current),
  );
  const [planningCandidate, setPlanningCandidate] = useState<DiscoveryCandidate>();
  const [planningSelection, setPlanningSelection] = useState<PlanningWheelSelection>(() => createPlanningWheelSelection(getDeviceTimeZone()));
  const [planningTimeZone, setPlanningTimeZone] = useState(() => getDeviceTimeZone());
  const [planningAnchor, setPlanningAnchor] = useState(() => new Date());
  const [planningMessage, setPlanningMessage] = useState<string>();
  const [plannedConfirmation, setPlannedConfirmation] = useState<{ id: string; name: string }>();
  const [savingPlan, setSavingPlan] = useState(false);
  const initialMarkerRenderLogged = useRef(false);

  const selectMarker = (candidateId?: string) =>
    dispatchMap({ type: 'select-candidate', candidateId });

  const loadViewport = async (
    viewport: Region,
    requestedLocation: DiscoveryLocation,
    phase: 'initial' | 'refresh',
    authToken = authGeneration.current,
  ) => {
    if (getAroundMeProviderMode(authIdentity) === 'demo') return;
    const requestId = loadGeneration.current + 1;
    loadGeneration.current = requestId;
    const requestIsStale = () => authToken !== authGeneration.current ||
      requestId !== loadGeneration.current;
    dispatchMap({ type: 'load-started', phase });
    const nearbyRequest = toNearbyViewportRequest(viewport);
    const requestedAt = new Date();
    const requestedDateTime = requestedAt.toISOString();
    const serverTimeZoneResult = await resolveLocationTimeZone(viewport.latitude, viewport.longitude);
    const serverTimeZone = serverTimeZoneResult.ok ? serverTimeZoneResult.value : undefined;
    if (requestIsStale()) return;
    const matchesRequestedCenter = requestedLocation
      ? distanceInKm(
          viewport.latitude,
          viewport.longitude,
          requestedLocation.latitude,
          requestedLocation.longitude,
        ) <= 1
      : false;
    const matchesPhysicalCenter = requestedLocation?.source === 'device' && matchesRequestedCenter;
    const resolvedTimeZone = selectMapViewportTimeZone({
      serverTimeZone,
      matchesPhysicalCenter,
      deviceTimeZone: deviceTimeZone.current,
    });
    const searchContext = resolvedTimeZone
      ? createMapViewportSearchContext(viewport.latitude, viewport.longitude, resolvedTimeZone)
      : undefined;
    const activeDiscoveryContext = searchContext
      ? createMapViewportDiscoveryContext(searchContext, requestedDateTime)
      : undefined;
    const intelligenceOptions = {
      radiusMeters: nearbyRequest.radiusMeters!,
      availabilityMinutes: AROUND_ME_EVENT_HORIZON_MINUTES,
      nowWindowMinutes: DEFAULT_WHATS_ON_NOW_CONTROLS.nowWindowMinutes,
    };
    const placesPromise = activeDiscoveryContext
      ? googleMapsIntelligenceProvider.discoverStructured(
          activeDiscoveryContext,
          { ...intelligenceOptions, maxCandidates: nearbyRequest.maxCandidates!, strategy: 'broad_nearby' },
        )
      : Promise.resolve({
          candidates: [],
          health: 'UNAVAILABLE' as const,
          semanticGrounding: 'disabled' as const,
          message: "Couldn't confirm the map's local time.",
        });
    const eventsPromise = activeDiscoveryContext
      ? ticketmasterEventIntelligenceProvider.discover(activeDiscoveryContext, { ...intelligenceOptions, maxCandidates: 10 })
      : Promise.resolve({ candidates: [], health: 'UNAVAILABLE' as const, message: "Couldn't confirm the map's local time." });
    const [places, events] = await Promise.all([placesPromise, eventsPromise]);
    if (requestIsStale()) return;

    const rawCandidates = [...places.candidates, ...events.candidates];
    const refreshedAt = new Date();
    const eligiblePool = activeDiscoveryContext
      ? buildEligibleCandidatePool(
          rawCandidates,
          createEligibilityContextFromDiscovery(activeDiscoveryContext, {
            availabilityMinutes: AROUND_ME_EVENT_HORIZON_MINUTES,
            maximumDistanceKm: nearbyRequest.radiusMeters! / 1_000,
            evidenceObservedAt: refreshedAt.toISOString(),
            now: refreshedAt,
          }),
        )
      : undefined;
    const incoming = eligiblePool?.eligibleCandidates.slice(0, MAX_AROUND_ME_VISIBLE_CANDIDATES) ?? [];
    const providerHealth = places.health === 'HEALTHY' && events.health === 'HEALTHY'
      ? 'HEALTHY'
      : places.health === 'UNAVAILABLE' && events.health === 'UNAVAILABLE'
        ? 'UNAVAILABLE'
        : 'DEGRADED';
    if (__DEV__) {
      console.info(`[SponSays discovery] ${JSON.stringify({
        ...createWhatsOnNowTrace(rawCandidates, '', refreshedAt),
        ...createAroundMeOpportunityDiagnostics(
          rawCandidates,
          refreshedAt,
          resolvedTimeZone,
        ),
        ...eligiblePool?.diagnostics,
        resolvedTimeZone,
        locationMode: 'map_viewport',
        searchLocationLabel: 'Map viewport',
        searchTimeZone: resolvedTimeZone,
        searchCenterSource: 'map_viewport',
        semanticGrounding: places.semanticGrounding,
        providerHealth,
      })}`);
    }
    if (incoming.length) {
      dispatchMap({
        type: 'load-committed',
        viewport,
        candidates: incoming,
        timeZone: activeDiscoveryContext?.timeZone,
      });
    } else if (providerHealth === 'HEALTHY') {
      dispatchMap({
        type: 'load-committed',
        viewport,
        candidates: [],
        timeZone: activeDiscoveryContext?.timeZone,
      });
    } else {
      dispatchMap({ type: 'load-failed' });
    }
  };

  useEffect(() => {
    authGeneration.current += 1;
    loadGeneration.current += 1;
    const token = authGeneration.current;

    if (!authIdentity) {
      const demoLocation: DiscoveryLocation = { ...ADELAIDE_DEMO_LOCATION, source: 'demo', label: 'Adelaide Demo' };
      dispatchMap({
        type: 'set-demo',
        viewport: demoRegion,
        location: demoLocation,
        candidates: demoCandidates,
        timeZone: 'Australia/Adelaide',
      });
      map.current?.animateToRegion(demoRegion, 300);
      return;
    }

    dispatchMap({ type: 'reset-live', viewport: initialRegion, timeZone: deviceTimeZone.current });
    void getDiscoveryLocation().then((nextLocation) => {
      if (token !== authGeneration.current) return;
      if (!nextLocation) {
        dispatchMap({ type: 'load-failed', message: "We couldn't confirm your current location. Try again." });
        return;
      }
      const nextRegion = { latitude: nextLocation.latitude, longitude: nextLocation.longitude, latitudeDelta: 0.08, longitudeDelta: 0.08 };
      dispatchMap({ type: 'location-resolved', viewport: nextRegion, location: nextLocation });
      map.current?.animateToRegion(nextRegion, 350);
      return loadViewport(nextRegion, nextLocation, 'initial', token);
    }).catch(() => {
      if (token === authGeneration.current) dispatchMap({ type: 'load-failed' });
    });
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
    dispatchMap({ type: 'viewport-settled', viewport: next, live: Boolean(authIdentity) });
  };

  const refreshCurrentViewport = () => {
    if (!mapState.location || mapState.loadStatus === 'initial-loading' || mapState.loadStatus === 'refreshing') return;
    const token = authGeneration.current;
    void loadViewport(mapState.viewport, mapState.location, 'refresh', token).catch(() => {
      if (token === authGeneration.current) dispatchMap({ type: 'load-failed' });
    });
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

  const savePlan = async (candidate: DiscoveryCandidate) => {
    if (saveInFlight.current) return;
    saveInFlight.current = true;
    setSavingPlan(true);
    setPlanningMessage(undefined);
    const planId = planningPlanId.current ?? createPlannedExperienceId();
    planningPlanId.current = planId;
    const plan = buildAroundMePlannedExperience(candidate, planningSelection, planningTimeZone, planId);
    try {
      let savedPlan: PlannedExperience;
      if (user) {
        const result = await createMyPlannedExperience(plan);
        if (!result.data) {
          setPlanningMessage("We couldn't save this plan. Try again.");
          return;
        }
        savedPlan = result.data;
      } else {
        savedPlan = await saveDemoPlannedExperience(plan);
      }
      cachePlannedExperience(savedPlan);
      setPlanningCandidate(undefined);
      setPlannedConfirmation({ id: savedPlan.id, name: savedPlan.placeName });
      planningPlanId.current = undefined;
    } catch {
      setPlanningMessage("We couldn't save this plan. Try again.");
    } finally {
      saveInFlight.current = false;
      setSavingPlan(false);
    }
  };

  const planSelected = () => {
    if (!selected) return;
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

  const viewingPhysicalLocation = mapState.location
    ? distanceInKm(
        mapState.viewport.latitude,
        mapState.viewport.longitude,
        mapState.location.latitude,
        mapState.location.longitude,
      ) <= 1
    : false;
  const locationLabel = !authIdentity
    ? 'ADELAIDE DEMO'
    : !viewingPhysicalLocation ? 'MAP AREA'
      : 'CURRENT LOCATION';
  const planningIsEvent = planningCandidate ? isEventCandidate(planningCandidate) : false;
  const mapLoading = mapState.loadStatus === 'initial-loading' || mapState.loadStatus === 'refreshing';
  const refreshFailed = mapState.loadStatus === 'retry';

  return (
    <ScreenContainer scroll={false} contentStyle={styles.page}>
      <View style={styles.mapStage}>
        <MapView
          ref={map}
          provider={PROVIDER_GOOGLE}
          style={styles.map}
          customMapStyle={SPONSAYS_AROUND_ME_MAP_STYLE}
          initialRegion={initialRegion}
          showsUserLocation={mapState.location?.source === 'device'}
          showsMyLocationButton={mapState.location?.source === 'device'}
          onPress={(event) => {
            if (event.nativeEvent.action !== 'marker-press') selectMarker();
          }}
          onRegionChangeComplete={onRegionSettled}
        >
          {mapState.candidates.map((candidate) => {
            const identity = identityFor(candidate);
            const markerClass = mapMarkerClass(candidate);
            return (
              <Marker
                key={identity}
                coordinate={{ latitude: candidate.latitude, longitude: candidate.longitude }}
                pinColor={mapState.selectedCandidateId === identity ? colors.coral : colors.blue}
                accessibilityLabel={`${markerClass}: ${candidate.name}`}
                onPress={() => selectMarker(identity)}
              />
            );
          })}
        </MapView>

        <View pointerEvents="none" style={styles.headerOverlay}>
          <BrandMark compact />
          <Text style={styles.title}>Around Me</Text>
          <Text style={styles.locationLabel}>{locationLabel}</Text>
          <Text style={styles.nowLabel}>Open or happening now</Text>
        </View>

        {authIdentity && (mapLoading || mapState.searchAreaDirty || refreshFailed) ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={refreshFailed ? 'Retry refreshing this map area' : 'Refresh this map area'}
            disabled={mapLoading}
            onPress={refreshCurrentViewport}
            style={[styles.refreshButton, refreshFailed && styles.refreshButtonRetry]}
          >
            {mapLoading
              ? <ActivityIndicator size="small" color={colors.blueDark} />
              : <Ionicons name="refresh" size={20} color={refreshFailed ? colors.coral : colors.blueDark} />}
          </Pressable>
        ) : null}

        {plannedConfirmation ? (
          <View style={styles.confirmationBar}>
            <View style={styles.confirmationCopy}>
              <Text accessibilityLiveRegion="polite" style={styles.confirmationTitle}>You’re going.</Text>
              <Text numberOfLines={1} style={styles.confirmationName}>{plannedConfirmation.name}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={() => router.push('/planned')} style={styles.viewPlannedButton}>
              <Text style={styles.viewPlannedText}>View Planned</Text>
            </Pressable>
          </View>
        ) : mapState.message ? (
          <View style={styles.messageBar}>
            <Text accessibilityLiveRegion="polite" style={styles.message}>{mapState.message}</Text>
          </View>
        ) : null}

        <View style={styles.attributionRow}>
          {mapState.candidates.some((candidate) => candidate.provider === 'google_places') ? (
            <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://maps.google.com')}>
              <Text style={styles.attribution}>Places · Google Maps</Text>
            </Pressable>
          ) : null}
          {mapState.candidates.some(isEventCandidate) ? <Text style={styles.attribution}>Events · Ticketmaster</Text> : null}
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
            <CandidateSourceSummary candidate={selected} compact />
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" onPress={() => void openDirections(selected)} style={styles.secondaryAction}>
                <Ionicons name="navigate-outline" size={17} color={colors.blueDark} />
                <Text style={styles.secondaryActionText}>Get Directions</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={savingPlan} onPress={planSelected} style={styles.planAction}>
                {savingPlan ? <ActivityIndicator size="small" color={colors.surface} /> : <Text style={styles.planActionText}>I’M IN</Text>}
              </Pressable>
            </View>
          </View>
        ) : (
          <View pointerEvents="none" style={styles.tapHint}><Text style={styles.tapHintText}>Tap a pin to explore</Text></View>
        )}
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
                <Ionicons name="calendar-outline" size={20} color={colors.coral} />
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
            <Text style={styles.persistenceNote}>{user ? 'This will save to your private Planned list.' : 'Demo plans stay on this device.'}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Plan this experience" disabled={savingPlan} onPress={() => planningCandidate && void savePlan(planningCandidate)} style={[styles.confirmPlanButton, savingPlan && styles.disabled]}>
              {savingPlan ? <ActivityIndicator size="small" color={colors.surface} /> : <Text style={styles.confirmPlanText}>PLAN THIS</Text>}
            </Pressable>
            <Pressable accessibilityRole="button" disabled={savingPlan} onPress={closePlanning} style={styles.cancelButton}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  mapStage: { flex: 1, overflow: 'hidden', backgroundColor: colors.creamDeep },
  map: { flex: 1 },
  headerOverlay: { position: 'absolute', top: spacing.sm, left: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.lg, backgroundColor: colors.mapOverlayCream, ...shadows.card },
  title: { ...typography.heading2, color: colors.charcoal, marginTop: spacing.xxs },
  locationLabel: { ...typography.eyebrow, color: colors.coral, fontSize: 10, lineHeight: 14 },
  nowLabel: { ...typography.caption, color: colors.charcoalSoft, fontSize: 10, lineHeight: 14 },
  refreshButton: { position: 'absolute', top: spacing.sm, right: spacing.sm, width: controlHeights.icon, height: controlHeights.icon, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.mapOverlaySurface, borderWidth: 1, borderColor: colors.blue, ...shadows.card },
  refreshButtonRetry: { borderColor: colors.coral },
  messageBar: { position: 'absolute', top: 100, left: spacing.sm, right: spacing.sm, minHeight: controlHeights.icon, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingLeft: spacing.md, paddingRight: spacing.xs, borderRadius: radius.md, backgroundColor: colors.mapOverlayCream, ...shadows.card },
  message: { ...typography.caption, color: colors.charcoalSoft, flex: 1 },
  confirmationBar: { position: 'absolute', top: 100, left: spacing.sm, right: spacing.sm, minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.mapOverlayCream, ...shadows.card },
  confirmationCopy: { flex: 1 },
  confirmationTitle: { ...typography.bodyStrong, color: colors.charcoal },
  confirmationName: { ...typography.caption, color: colors.charcoalSoft },
  viewPlannedButton: { minHeight: controlHeights.icon, justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.blue },
  viewPlannedText: { ...typography.caption, color: colors.surface },
  attributionRow: { position: 'absolute', right: spacing.sm, bottom: 292, alignItems: 'flex-end', gap: 2, padding: spacing.xxs, borderRadius: radius.sm, backgroundColor: colors.mapOverlaySurface },
  attribution: { ...typography.caption, color: colors.charcoalSoft, fontSize: 9 },
  preview: { position: 'absolute', left: spacing.sm, right: spacing.sm, bottom: spacing.sm, minHeight: 242, maxHeight: 284, padding: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.mapOverlaySurface, borderWidth: 2, borderColor: colors.coral, ...shadows.card },
  previewHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  selectedIndicator: { width: 9, height: 9, marginTop: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.coral },
  previewCopy: { flex: 1 },
  previewName: { ...typography.heading2, color: colors.charcoal },
  previewMeta: { ...typography.caption, color: colors.blueDark, marginTop: spacing.xxs },
  eventTime: { ...typography.bodyStrong, color: colors.coral, marginTop: spacing.xxs },
  close: { width: controlHeights.icon, height: controlHeights.icon, marginTop: -spacing.xs, marginRight: -spacing.xs, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 'auto', paddingTop: spacing.sm },
  secondaryAction: { flex: 1, minHeight: controlHeights.secondary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  secondaryActionText: { ...typography.caption, color: colors.blueDark },
  planAction: { minWidth: 94, minHeight: controlHeights.secondary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.coral },
  planActionText: { ...typography.button, color: colors.surface, fontSize: 14 },
  tapHint: { position: 'absolute', bottom: spacing.lg, alignSelf: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.mapOverlayCharcoal },
  tapHintText: { ...typography.caption, color: colors.surface },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', padding: spacing.lg, backgroundColor: colors.modalBackdrop },
  modalCard: { padding: spacing.xl, borderRadius: radius.xl, backgroundColor: colors.surface, ...shadows.card },
  modalEyebrow: { ...typography.caption, color: colors.coral, letterSpacing: 1 },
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
