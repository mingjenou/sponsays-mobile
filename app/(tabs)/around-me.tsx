import { useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE, type Region } from 'react-native-maps';
import { CandidateSourceSummary } from '@/src/components/cards/CandidateSourceSummary';
import { ScreenContainer } from '@/src/components/layout/ScreenContainer';
import { BrandMark } from '@/src/components/typography/BrandMark';
import { useAuth } from '@/src/features/auth/useAuth';
import { discoverNearbyPlaces } from '@/src/features/discovery/aroundMeService';
import {
  AROUND_ME_DEBOUNCE_MS,
  AROUND_ME_EVENT_HORIZON_MINUTES,
  AROUND_ME_MARKER_ANCHOR,
  AROUND_ME_MARKER_BOTTOM_INSET,
  AROUND_ME_MARKER_SIZE,
  AROUND_ME_MARKER_TRACKING_MS,
  AROUND_ME_MARKER_WRAPPER_SIZE,
  AROUND_ME_SELECTED_MARKER_SIZE,
  findReusableViewport,
  getAroundMeMarkerZIndex,
  getMarkerIdentitiesToTrack,
  getMapPlanTimeOptions,
  hasMeaningfulViewportChange,
  mapMarkerClass,
  mergeAroundMeCandidates,
  toNearbyViewportRequest,
  type ViewportCacheEntry,
} from '@/src/features/discovery/aroundMeViewport';
import { getCandidateMapPresentation } from '@/src/features/discovery/candidateMapPresentation';
import { discoverRealEvents } from '@/src/features/discovery/eventDiscoveryService';
import { ADELAIDE_FALLBACK_LOCATION, getDiscoveryLocation, type DiscoveryLocation } from '@/src/features/discovery/locationService';
import { getAroundMeProviderMode } from '@/src/features/discovery/nearbyPlaces';
import { getDeviceTimeZone } from '@/src/features/discovery/zonedWhen';
import {
  createWhatsOnNowTrace,
  DEFAULT_WHATS_ON_NOW_CONTROLS,
} from '@/src/features/discovery/whatsOnNow';
import { buildCandidatePlannedExperience } from '@/src/features/planned/plannedLifecycle';
import { cachePlannedExperience, saveDemoPlannedExperience } from '@/src/features/planned/plannedCache';
import { createMyPlannedExperience } from '@/src/features/planned/plannedService';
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
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const markerTrackingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousSelectedIdentity = useRef<string | undefined>(undefined);
  const generation = useRef(0);
  const cache = useRef<ViewportCacheEntry[]>([]);
  const candidatesRef = useRef<DiscoveryCandidate[]>([]);
  const lastLoadedViewport = useRef<Region | undefined>(undefined);
  const [region, setRegion] = useState<Region>(initialRegion);
  const [location, setLocation] = useState<DiscoveryLocation>();
  const [candidates, setCandidates] = useState<DiscoveryCandidate[]>([]);
  const [selectedIdentity, setSelectedIdentity] = useState<string>();
  const [trackedMarkerIdentities, setTrackedMarkerIdentities] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string>();
  const [planningCandidate, setPlanningCandidate] = useState<DiscoveryCandidate>();
  const [savingPlan, setSavingPlan] = useState(false);

  const selectMarker = (nextIdentity?: string) => {
    if (markerTrackingTimer.current) clearTimeout(markerTrackingTimer.current);
    const identities = getMarkerIdentitiesToTrack(previousSelectedIdentity.current, nextIdentity);
    previousSelectedIdentity.current = nextIdentity;
    setTrackedMarkerIdentities(new Set(identities));
    setSelectedIdentity(nextIdentity);
    markerTrackingTimer.current = setTimeout(() => {
      setTrackedMarkerIdentities(new Set());
      markerTrackingTimer.current = null;
    }, AROUND_ME_MARKER_TRACKING_MS);
  };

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
    const cached = force ? undefined : findReusableViewport(cache.current, viewport);
    if (cached) {
      if (token !== generation.current) return;
      updateCandidates(mergeAroundMeCandidates(candidatesRef.current, cached.candidates));
      lastLoadedViewport.current = cached.viewport;
      setLoading(false);
      return;
    }

    // Mark the viewport as requested before I/O so the map's initial/animated
    // completion callbacks cannot enqueue the same provider work twice.
    lastLoadedViewport.current = viewport;
    setLoading(true);
    setMessage(requestedLocation?.source === 'adelaide_fallback' ? requestedLocation.message : undefined);
    const nearbyRequest = toNearbyViewportRequest(viewport);
    const requestedAt = new Date();
    const requestedDateTime = requestedAt.toISOString();
    const resolvedTimeZone = getDeviceTimeZone();
    const [places, events] = await Promise.all([
      discoverNearbyPlaces(nearbyRequest),
      discoverRealEvents({
        query: '',
        latitude: viewport.latitude,
        longitude: viewport.longitude,
        radiusMeters: nearbyRequest.radiusMeters!,
        requestedDateTime,
        availabilityMinutes: AROUND_ME_EVENT_HORIZON_MINUTES,
        destinationTimeZone: resolvedTimeZone,
        timeMode: 'NOW',
        nowWindowMinutes: DEFAULT_WHATS_ON_NOW_CONTROLS.nowWindowMinutes,
        maxCandidates: 10,
      }),
    ]);
    if (token !== generation.current) return;

    const rawCandidates = [...places.candidates, ...events.candidates];
    const refreshedAt = new Date();
    const incoming = mergeAroundMeCandidates([], rawCandidates, refreshedAt);
    const providerHealth = places.health === 'HEALTHY' && events.health === 'HEALTHY'
      ? 'HEALTHY'
      : places.health === 'UNAVAILABLE' && events.health === 'UNAVAILABLE'
        ? 'UNAVAILABLE'
        : 'DEGRADED';
    if (__DEV__) {
      console.info(`[SponSays discovery] ${JSON.stringify({
        ...createWhatsOnNowTrace(rawCandidates, '', refreshedAt),
        resolvedTimeZone,
        providerHealth,
      })}`);
    }
    if (incoming.length) {
      const merged = mergeAroundMeCandidates(candidatesRef.current, incoming);
      updateCandidates(merged);
      cache.current = [{ viewport, candidates: incoming, loadedAt: Date.now() }, ...cache.current].slice(0, 8);
      lastLoadedViewport.current = viewport;
      if (places.health !== 'HEALTHY' || events.health !== 'HEALTHY') setMessage('Some nearby discoveries could not be refreshed.');
    } else if (providerHealth === 'HEALTHY') {
      updateCandidates([]);
      lastLoadedViewport.current = viewport;
      setMessage('Nothing suitable is available right now.');
    } else {
      updateCandidates(mergeAroundMeCandidates([], candidatesRef.current, refreshedAt));
      setMessage("Couldn't refresh nearby places.");
    }
    setLoading(false);
  };

  useEffect(() => {
    generation.current += 1;
    const token = generation.current;
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    cache.current = [];
    lastLoadedViewport.current = undefined;
    updateCandidates([]);
    setLoading(false);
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
      map.current?.animateToRegion(nextRegion, 350);
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      void loadViewport(nextRegion, nextLocation, false, token);
    });

    return () => { if (refreshTimer.current) clearTimeout(refreshTimer.current); };
  // Identity changes reset provider data; map motion is handled by the debounced callback below.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authIdentity]);

  useEffect(() => () => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    if (markerTrackingTimer.current) clearTimeout(markerTrackingTimer.current);
  }, []);

  useEffect(() => {
    const temporalFilter = setInterval(() => {
      updateCandidates(mergeAroundMeCandidates([], candidatesRef.current, new Date()));
    }, 60_000);
    return () => clearInterval(temporalFilter);
  }, []);

  const selected = useMemo(() => candidates.find((candidate) => identityFor(candidate) === selectedIdentity), [candidates, selectedIdentity]);

  const onRegionSettled = (next: Region) => {
    setRegion(next);
    if (getAroundMeProviderMode(authIdentity) === 'demo' || !hasMeaningfulViewportChange(lastLoadedViewport.current, next)) return;
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => void loadViewport(next), AROUND_ME_DEBOUNCE_MS);
  };

  const savePlan = async (candidate: DiscoveryCandidate, plannedFor: string) => {
    setSavingPlan(true);
    const plan = buildCandidatePlannedExperience(candidate, plannedFor, undefined, getDeviceTimeZone());
    try {
      if (user) {
        const result = await createMyPlannedExperience(plan);
        if (!result.data) {
          setMessage("Couldn't save this plan right now.");
          return;
        }
        cachePlannedExperience(result.data);
      } else {
        await saveDemoPlannedExperience(plan);
      }
      setPlanningCandidate(undefined);
      router.push({ pathname: '/planned/[id]', params: { id: plan.id } });
    } catch {
      setMessage("Couldn't save this plan right now.");
    } finally {
      setSavingPlan(false);
    }
  };

  const planSelected = () => {
    if (!selected) return;
    if (isEventCandidate(selected)) void savePlan(selected, selected.startsAt);
    else setPlanningCandidate(selected);
  };

  const locationLabel = !authIdentity
    ? 'ADELAIDE DEMO'
    : location?.source === 'device' ? 'CURRENT LOCATION' : 'ADELAIDE FALLBACK';

  return (
    <ScreenContainer scroll={false} contentStyle={styles.page}>
      <View style={styles.mapStage}>
        <MapView
          ref={map}
          provider={PROVIDER_GOOGLE}
          style={styles.map}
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
                tracksViewChanges={trackedMarkerIdentities.has(identity)}
                zIndex={getAroundMeMarkerZIndex(selectedMarker)}
                title={candidate.name}
                description={isEventCandidate(candidate) ? eventDateLabel(candidate) : candidate.category}
                accessibilityLabel={`${markerClass}: ${candidate.name}`}
                onPress={() => selectMarker(identity)}
              >
                <View collapsable={false} style={styles.markerWrapper}>
                  <View style={[
                    styles.marker,
                    (markerPresentation.family === 'event' || markerPresentation.family === 'food_drink') && styles.coralMarker,
                    markerPresentation.family === 'activity' && styles.activityMarker,
                    selectedMarker && styles.selectedMarker,
                  ]}>
                    <Ionicons
                      name={markerPresentation.icon}
                      size={selectedMarker ? 18 : 14}
                      color={markerPresentation.family === 'activity' ? colors.coral : colors.surface}
                    />
                  </View>
                </View>
              </Marker>
            );
          })}
        </MapView>

        <View pointerEvents="none" style={styles.headerOverlay}>
          <BrandMark compact />
          <Text style={styles.title}>Around Me</Text>
          <Text style={styles.locationLabel}>{locationLabel}</Text>
          <Text style={styles.nowLabel}>Open or happening now</Text>
        </View>

        {loading ? (
          <View style={styles.loadingBadge}>
            <ActivityIndicator size="small" color={colors.blueDark} />
            <Text style={styles.loadingText}>Refreshing map…</Text>
          </View>
        ) : null}

        {message ? (
          <View style={styles.messageBar}>
            <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
            {authIdentity ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Retry nearby discovery" onPress={() => void loadViewport(region, location, true)} style={styles.retry}>
                <Ionicons name="refresh" size={18} color={colors.blueDark} />
              </Pressable>
            ) : null}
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

      <Modal visible={Boolean(planningCandidate)} transparent animationType="fade" onRequestClose={() => setPlanningCandidate(undefined)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEyebrow}>PLAN A TIME</Text>
            <Text style={styles.modalTitle}>When should this happen?</Text>
            <Text style={styles.modalCopy}>Choose a time for {planningCandidate?.name}. Nothing is scheduled until you choose.</Text>
            {getMapPlanTimeOptions().map((option) => (
              <Pressable key={option.value} accessibilityRole="button" disabled={savingPlan} onPress={() => planningCandidate && void savePlan(planningCandidate, option.value)} style={[styles.timeOption, savingPlan && styles.disabled]}>
                <Text style={styles.timeOptionText}>{option.label}</Text>
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" disabled={savingPlan} onPress={() => setPlanningCandidate(undefined)} style={styles.cancelButton}>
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
  loadingBadge: { position: 'absolute', top: spacing.sm, right: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, minHeight: controlHeights.compact, borderRadius: radius.pill, backgroundColor: colors.mapOverlaySurface, ...shadows.card },
  loadingText: { ...typography.caption, color: colors.charcoal },
  messageBar: { position: 'absolute', top: 100, left: spacing.sm, right: spacing.sm, minHeight: controlHeights.icon, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingLeft: spacing.md, paddingRight: spacing.xs, borderRadius: radius.md, backgroundColor: colors.mapOverlayCream, ...shadows.card },
  message: { ...typography.caption, color: colors.charcoalSoft, flex: 1 },
  retry: { width: controlHeights.icon, height: controlHeights.icon, alignItems: 'center', justifyContent: 'center' },
  markerWrapper: { width: AROUND_ME_MARKER_WRAPPER_SIZE, height: AROUND_ME_MARKER_WRAPPER_SIZE, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: AROUND_ME_MARKER_BOTTOM_INSET, overflow: 'visible' },
  marker: { width: AROUND_ME_MARKER_SIZE, height: AROUND_ME_MARKER_SIZE, alignItems: 'center', justifyContent: 'center', borderRadius: AROUND_ME_MARKER_SIZE / 2, backgroundColor: colors.blueDark, borderWidth: 3, borderColor: colors.surface, ...shadows.card },
  coralMarker: { backgroundColor: colors.coral },
  activityMarker: { backgroundColor: colors.cream, borderColor: colors.blueDark },
  selectedMarker: { width: AROUND_ME_SELECTED_MARKER_SIZE, height: AROUND_ME_SELECTED_MARKER_SIZE, borderRadius: AROUND_ME_SELECTED_MARKER_SIZE / 2, borderWidth: 4, borderColor: colors.charcoal, zIndex: 3, elevation: 5 },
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
  timeOption: { minHeight: controlHeights.input, justifyContent: 'center', paddingHorizontal: spacing.md, marginTop: spacing.xs, borderRadius: radius.md, backgroundColor: colors.creamDeep, borderWidth: 1, borderColor: colors.border },
  timeOptionText: { ...typography.bodyStrong, color: colors.charcoal },
  disabled: { opacity: 0.6 },
  cancelButton: { minHeight: controlHeights.secondary, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  cancelText: { ...typography.bodyStrong, color: colors.charcoalSoft },
});
