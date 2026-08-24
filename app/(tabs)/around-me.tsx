import { useEffect, useMemo, useRef, useState } from 'react';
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
  AROUND_ME_MARKER_ANCHOR,
  createAroundMeOpportunityDiagnostics,
  findReusableViewport,
  getAroundMeMarkerZIndex,
  hasMeaningfulViewportChange,
  mapMarkerClass,
  mergeAroundMeCandidates,
  toNearbyViewportRequest,
  type ViewportCacheEntry,
} from '@/src/features/discovery/aroundMeViewport';
import {
  getAroundMeMarkerImage,
  preloadAroundMeMarkerAssets,
} from '@/src/features/discovery/aroundMeMarkerAssets';
import { SPONSAYS_AROUND_ME_MAP_STYLE } from '@/src/features/discovery/aroundMeMapStyle';
import { getCandidateMapPresentation } from '@/src/features/discovery/candidateMapPresentation';
import { createMapViewportDiscoveryContext } from '@/src/features/discovery/context';
import { googleMapsIntelligenceProvider } from '@/src/features/discovery/mapIntelligence';
import { ticketmasterEventIntelligenceProvider } from '@/src/features/discovery/eventIntelligence';
import { ADELAIDE_FALLBACK_LOCATION, getDiscoveryLocation, type DiscoveryLocation } from '@/src/features/discovery/locationService';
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
import { resolveCurrentLocationTimeZone } from '@/src/features/discovery/timeZoneResolution';
import { isTwentyFourHourPlace } from '@/src/features/discovery/placeAvailability';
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

const initialRegion: Region = { ...ADELAIDE_FALLBACK_LOCATION, latitudeDelta: 0.11, longitudeDelta: 0.11 };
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
  const generation = useRef(0);
  const viewportRequestGeneration = useRef(0);
  const deviceTimeZone = useRef(getDeviceTimeZone());
  const cache = useRef<ViewportCacheEntry[]>([]);
  const candidatesRef = useRef<DiscoveryCandidate[]>([]);
  const lastLoadedViewport = useRef<Region | undefined>(undefined);
  const settledViewport = useRef<Region>(initialRegion);
  const markerAssetsReadyRef = useRef(false);
  const [region, setRegion] = useState<Region>(initialRegion);
  const [location, setLocation] = useState<DiscoveryLocation>();
  const [candidates, setCandidates] = useState<DiscoveryCandidate[]>([]);
  const [selectedIdentity, setSelectedIdentity] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [mapSearchDirty, setMapSearchDirty] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [message, setMessage] = useState<string>();
  const [planningCandidate, setPlanningCandidate] = useState<DiscoveryCandidate>();
  const [planningSelection, setPlanningSelection] = useState<PlanningWheelSelection>(() => createPlanningWheelSelection(getDeviceTimeZone()));
  const [locationTimeZone, setLocationTimeZone] = useState<string | undefined>(() => getDeviceTimeZone());
  const [planningTimeZone, setPlanningTimeZone] = useState(() => getDeviceTimeZone());
  const [planningAnchor, setPlanningAnchor] = useState(() => new Date());
  const [planningMessage, setPlanningMessage] = useState<string>();
  const [plannedConfirmation, setPlannedConfirmation] = useState<{ id: string; name: string }>();
  const [savingPlan, setSavingPlan] = useState(false);
  const [markerAssetsReady, setMarkerAssetsReady] = useState(false);
  const initialMarkerRenderLogged = useRef(false);

  const selectMarker = (nextIdentity?: string) => setSelectedIdentity(nextIdentity);

  const updateCandidates = (next: DiscoveryCandidate[]) => {
    candidatesRef.current = next;
    setCandidates(next);
    setSelectedIdentity((current) => current && next.some((candidate) => identityFor(candidate) === current)
      ? current
      : undefined);
  };

  const loadViewport = async (
    viewport: Region,
    requestedLocation = location,
    force = false,
    token = generation.current,
  ) => {
    if (getAroundMeProviderMode(authIdentity) === 'demo') return;
    const requestGeneration = viewportRequestGeneration.current + 1;
    viewportRequestGeneration.current = requestGeneration;
    const requestIsStale = () => token !== generation.current ||
      requestGeneration !== viewportRequestGeneration.current;
    const cached = force ? undefined : findReusableViewport(cache.current, viewport);
    if (cached) {
      if (requestIsStale()) return;
      updateCandidates(mergeAroundMeCandidates(candidatesRef.current, cached.candidates, new Date(), cached.timeZone));
      setLocationTimeZone(cached.timeZone);
      lastLoadedViewport.current = cached.viewport;
      setMapSearchDirty(false);
      setRefreshFailed(false);
      setLoading(false);
      return;
    }

    // Mark the viewport as requested before I/O so the map's initial/animated
    // completion callbacks cannot enqueue the same provider work twice.
    lastLoadedViewport.current = viewport;
    setLoading(true);
    setRefreshFailed(false);
    setMessage(requestedLocation?.source === 'adelaide_fallback' ? requestedLocation.message : undefined);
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
      labelledFallbackTimeZone: requestedLocation?.source === 'adelaide_fallback' && matchesRequestedCenter
        ? 'Australia/Adelaide'
        : undefined,
    });
    const searchContext = resolvedTimeZone
      ? createMapViewportSearchContext(viewport.latitude, viewport.longitude, resolvedTimeZone)
      : undefined;
    const activeDiscoveryContext = searchContext
      ? createMapViewportDiscoveryContext(searchContext, requestedDateTime)
      : undefined;
    setLocationTimeZone(activeDiscoveryContext?.timeZone);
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
    const incoming = mergeAroundMeCandidates([], rawCandidates, refreshedAt, resolvedTimeZone);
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
          markerAssetsReadyRef.current,
        ),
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
      const merged = mergeAroundMeCandidates(candidatesRef.current, incoming, refreshedAt, resolvedTimeZone);
      updateCandidates(merged);
      cache.current = [{ viewport, candidates: incoming, timeZone: activeDiscoveryContext?.timeZone, loadedAt: Date.now() }, ...cache.current].slice(0, 8);
      lastLoadedViewport.current = viewport;
      setMapSearchDirty(false);
      setRefreshFailed(false);
    } else if (providerHealth === 'HEALTHY') {
      updateCandidates([]);
      lastLoadedViewport.current = viewport;
      setMapSearchDirty(false);
      setRefreshFailed(false);
    } else {
      updateCandidates(mergeAroundMeCandidates([], candidatesRef.current, refreshedAt, resolvedTimeZone));
      setMapSearchDirty(true);
      setRefreshFailed(true);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    void preloadAroundMeMarkerAssets()
      .then(() => {
        if (!active) return;
        markerAssetsReadyRef.current = true;
        setMarkerAssetsReady(true);
        if (__DEV__) console.info(`[SponSays map markers] ${JSON.stringify({
          markerAssetsReady: true,
          markerCandidateCount: candidatesRef.current.length,
        })}`);
      })
      .catch(() => {
        if (!active) return;
        markerAssetsReadyRef.current = false;
        setMarkerAssetsReady(false);
        if (__DEV__) console.info('[SponSays map markers] optional asset preload unavailable; bundled marker resources remain active');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    generation.current += 1;
    viewportRequestGeneration.current += 1;
    const token = generation.current;
    cache.current = [];
    lastLoadedViewport.current = undefined;
    settledViewport.current = initialRegion;
    updateCandidates([]);
    setLoading(false);
    setMapSearchDirty(false);
    setRefreshFailed(false);
    setMessage(undefined);

    if (!authIdentity) {
      const demoLocation: DiscoveryLocation = { ...ADELAIDE_FALLBACK_LOCATION, source: 'adelaide_fallback', label: 'Adelaide Demo' };
      setLocation(demoLocation);
      setRegion(initialRegion);
      updateCandidates(demoCandidates);
      map.current?.animateToRegion(initialRegion, 300);
      return;
    }

    setLoading(true);
    void getDiscoveryLocation().then((nextLocation) => {
      if (token !== generation.current) return;
      const nextRegion = { latitude: nextLocation.latitude, longitude: nextLocation.longitude, latitudeDelta: 0.08, longitudeDelta: 0.08 };
      setLocation(nextLocation);
      setRegion(nextRegion);
      settledViewport.current = nextRegion;
      map.current?.animateToRegion(nextRegion, 350);
      void loadViewport(nextRegion, nextLocation, false, token);
    });
  // Identity changes reset provider data; later map motion is user-refreshed explicitly.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authIdentity]);

  useEffect(() => {
    if (!location) return;
    if (!authIdentity) {
      setLocationTimeZone(getDeviceTimeZone());
      return;
    }
    let active = true;
    void resolveCurrentLocationTimeZone(location.latitude, location.longitude, {
      resolveServerTimeZone: async (latitude, longitude) => {
        const result = await resolveLocationTimeZone(latitude, longitude);
        return result.ok ? result.value : undefined;
      },
    }).then((resolution) => {
      if (active && resolution) setLocationTimeZone(resolution.timeZone);
    });
    return () => { active = false; };
  }, [authIdentity, location]);

  useEffect(() => {
    const temporalFilter = setInterval(() => {
      updateCandidates(mergeAroundMeCandidates([], candidatesRef.current, new Date(), locationTimeZone));
    }, 60_000);
    return () => clearInterval(temporalFilter);
  }, [locationTimeZone]);

  const selected = useMemo(() => candidates.find((candidate) => identityFor(candidate) === selectedIdentity), [candidates, selectedIdentity]);

  useEffect(() => {
    if (!__DEV__ || candidates.length === 0) return;
    const initialMarkerRenderComplete = initialMarkerRenderLogged.current || candidates.length > 0;
    initialMarkerRenderLogged.current = initialMarkerRenderComplete;
    console.info(`[SponSays map marker lifecycle] ${JSON.stringify({
      aroundMeCandidateCount: candidates.length,
      markerComponentCount: candidates.length,
      markerAssetsReady,
      initialMarkerRenderComplete,
      selectedMarkerId: selectedIdentity,
      selected24HourCandidateCount: selected && locationTimeZone && !isEventCandidate(selected) &&
        isTwentyFourHourPlace(selected, new Date().toISOString(), locationTimeZone) ? 1 : 0,
    })}`);
  }, [candidates, locationTimeZone, markerAssetsReady, selected, selectedIdentity]);

  const onRegionSettled = (next: Region) => {
    setRegion(next);
    settledViewport.current = next;
    if (getAroundMeProviderMode(authIdentity) === 'demo' || !hasMeaningfulViewportChange(lastLoadedViewport.current, next)) return;
    viewportRequestGeneration.current += 1;
    setLoading(false);
    setMapSearchDirty(true);
    setRefreshFailed(false);
  };

  const refreshCurrentViewport = () => {
    if (loading) return;
    void loadViewport(settledViewport.current, location, true);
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
      : locationTimeZone;
    if (!nextTimeZone) {
      setMessage("Couldn't confirm the map's local time. Try this area again.");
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

  const viewingPhysicalLocation = location
    ? distanceInKm(region.latitude, region.longitude, location.latitude, location.longitude) <= 1
    : false;
  const locationLabel = !authIdentity
    ? 'ADELAIDE DEMO'
    : !viewingPhysicalLocation ? 'MAP AREA'
      : location?.source === 'device' ? 'CURRENT LOCATION' : 'ADELAIDE DEMO FALLBACK';
  const planningIsEvent = planningCandidate ? isEventCandidate(planningCandidate) : false;

  return (
    <ScreenContainer scroll={false} contentStyle={styles.page}>
      <View style={styles.mapStage}>
        <MapView
          ref={map}
          provider={PROVIDER_GOOGLE}
          style={styles.map}
          customMapStyle={SPONSAYS_AROUND_ME_MAP_STYLE}
          initialRegion={initialRegion}
          showsUserLocation={location?.source === 'device'}
          showsMyLocationButton={location?.source === 'device'}
          onRegionChangeComplete={onRegionSettled}
        >
          {candidates.map((candidate) => {
            const identity = identityFor(candidate);
            const markerClass = mapMarkerClass(candidate);
            const markerPresentation = getCandidateMapPresentation(candidate);
            const selectedMarker = selectedIdentity === identity;
            return (
              <Marker
                key={identity}
                identifier={identity}
                coordinate={{ latitude: candidate.latitude, longitude: candidate.longitude }}
                anchor={AROUND_ME_MARKER_ANCHOR}
                image={getAroundMeMarkerImage(markerPresentation.icon)}
                zIndex={getAroundMeMarkerZIndex(selectedMarker)}
                title={candidate.name}
                description={isEventCandidate(candidate) ? eventDateLabel(candidate) : candidate.category}
                accessibilityLabel={`${markerClass}: ${candidate.name}`}
                accessibilityState={{ selected: selectedMarker }}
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

        {authIdentity && (loading || mapSearchDirty || refreshFailed) ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={refreshFailed ? 'Retry refreshing this map area' : 'Refresh this map area'}
            disabled={loading}
            onPress={refreshCurrentViewport}
            style={[styles.refreshButton, refreshFailed && styles.refreshButtonRetry]}
          >
            {loading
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
        ) : message ? (
          <View style={styles.messageBar}>
            <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
          </View>
        ) : null}

        <View style={styles.attributionRow}>
          {candidates.some((candidate) => candidate.provider === 'google_places') ? (
            <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://maps.google.com')}>
              <Text style={styles.attribution}>Places · Google Maps</Text>
            </Pressable>
          ) : null}
          {candidates.some(isEventCandidate) ? <Text style={styles.attribution}>Events · Ticketmaster</Text> : null}
        </View>

        {selected ? (
          <View style={[styles.preview, isEventCandidate(selected) && styles.eventPreview]}>
            <View style={styles.previewHeading}>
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
  preview: { position: 'absolute', left: spacing.sm, right: spacing.sm, bottom: spacing.sm, minHeight: 242, maxHeight: 284, padding: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.mapOverlaySurface, borderWidth: 1, borderColor: colors.blue, ...shadows.card },
  eventPreview: { borderColor: colors.coral },
  previewHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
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
