import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createDoDiscoveryContext } from '../src/features/discovery/context';
import {
  createDiscoveryEligibilityDiagnostics,
  FUTURE_HOURS_CONTRACT_SAMPLE_MINIMUM,
} from '../src/features/discovery/eligibilityDiagnostics';
import { eventOverlapsAvailability } from '../src/features/discovery/eventAvailability';
import { translateToGoogleTextSearch } from '../src/features/discovery/googlePlaces';
import { createDefaultDiscoveryFilters } from '../src/features/discovery/options';
import { buildDiscoveryProviderRequests } from '../src/features/discovery/providerRequests';
import { getDiscoverySourceStrategy, getPlaceDiscoveryStrategy } from '../src/features/discovery/sourceStrategy';
import { normalizeTicketmasterResponse } from '../src/features/discovery/ticketmaster';
import { assessWhatsOnNowCandidate } from '../src/features/discovery/whatsOnNow';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import {
  getDoProviderSearchRadiusMeters,
  getDoSearchRadiusMeters,
} from '../src/features/recommendations/distanceStrategy';
import { SPONTANEOUS_CONFIG } from '../src/features/recommendations/engine/weights';
import {
  applyHardFilters,
  createEligibilityContextFromRecommendation,
} from '../src/features/recommendations/engine/filters';
import { makeRecommendation } from '../src/features/recommendations/engine';
import { buildResultControlledPool } from '../src/features/recommendations/resultControls';
import type { RecommendationContext } from '../src/features/recommendations/engine';
import type { DiscoveryFilters } from '../src/features/discovery/types';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const selected = '2026-08-26T10:00:00.000Z'; // Wednesday 8 PM Melbourne.
const beforeSelected = new Date('2026-08-26T08:00:00.000Z');

const place = (id: string, periods?: PlaceCandidate['regularOpeningPeriods']): PlaceCandidate => ({
  id,
  providerId: id,
  provider: 'google_places',
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: id,
  category: 'restaurant',
  primaryType: 'restaurant',
  types: ['restaurant'],
  latitude: -37.8136,
  longitude: 144.9631,
  distanceKm: 1,
  tags: ['restaurant', 'food'],
  ...(periods === undefined ? {} : { regularOpeningPeriods: periods }),
});

const scheduledEvent = (
  id: string,
  startsAt: string,
  attendanceMode: EventCandidate['attendanceMode'] = 'FIXED_START',
): EventCandidate => ({
  id,
  providerId: id,
  provider: 'ticketmaster',
  source: 'ticketmaster_discovery',
  sourceName: 'Ticketmaster',
  sourceType: 'ticketing',
  kind: 'EVENT',
  name: id,
  latitude: -37.8136,
  longitude: 144.9631,
  distanceKm: 1,
  tags: ['event', 'music'],
  startsAt,
  endsAt: '2026-08-26T12:30:00.000Z',
  attendanceMode,
  opportunityScarcity: 0.9,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
});

const recommendationContext = (
  timeMode: 'NOW' | 'FUTURE',
  requestedDateTime: string,
  timeZone: string,
): RecommendationContext => {
  const filters = createDefaultDiscoveryFilters(beforeSelected);
  return {
    discoveryIntent: createDiscoveryIntent('', filters),
    interests: [],
    maximumDistanceKm: 20,
    availableMinutes: 120,
    requestedDateTime,
    timeZone,
    timeMode,
    partySize: 'two',
    requireOpenNow: timeMode === 'NOW',
    rejectedPlaceIds: [],
  };
};

test('fixed event start is authoritative while explicitly continuous attendance may overlap', () => {
  const veraBlue = scheduledEvent('VERA BLUE', '2026-08-26T09:30:00.000Z');
  const sameStart = scheduledEvent('same-start', selected);
  const later = scheduledEvent('later', '2026-08-26T10:30:00.000Z');
  const continuous = scheduledEvent('continuous', '2026-08-26T08:00:00.000Z', 'CONTINUOUS');
  const unknown = scheduledEvent('unknown', '2026-08-26T09:30:00.000Z', 'UNKNOWN');

  assert.equal(eventOverlapsAvailability(veraBlue, selected, 120, beforeSelected, 'FUTURE'), false);
  assert.equal(eventOverlapsAvailability(sameStart, selected, 120, beforeSelected, 'FUTURE'), true);
  assert.equal(eventOverlapsAvailability(later, selected, 120, beforeSelected, 'FUTURE'), true);
  assert.equal(eventOverlapsAvailability(continuous, selected, 120, beforeSelected, 'FUTURE'), true);
  assert.equal(eventOverlapsAvailability(unknown, selected, 120, beforeSelected, 'FUTURE'), false);
  assert.deepEqual(applyHardFilters([veraBlue], recommendationContext('FUTURE', selected, 'Australia/Melbourne')), []);
});

test('NOW excludes an already-started fixed event but permits verified continuous entry', () => {
  const now = new Date(selected);
  const fixed = scheduledEvent('fixed', '2026-08-26T09:30:00.000Z');
  const continuous = { ...fixed, id: 'continuous', providerId: 'continuous', attendanceMode: 'CONTINUOUS' as const };
  assert.equal(assessWhatsOnNowCandidate(fixed, now).exclusionReason, 'ALREADY_STARTED');
  assert.equal(assessWhatsOnNowCandidate(continuous, now).state, 'CURRENT_EVENT');
});

test('Ticketmaster scheduled events normalize to fixed-start attendance', () => {
  const normalized = normalizeTicketmasterResponse({
    _embedded: { events: [{
      id: 'tm-1',
      name: 'Scheduled show',
      url: 'https://tickets.example/tm-1',
      dates: { start: { dateTime: selected }, status: { code: 'onsale' } },
      _embedded: { venues: [{
        name: 'Venue',
        timezone: 'Australia/Melbourne',
        location: { latitude: '-37.8136', longitude: '144.9631' },
      }] },
    }] },
  }, {
    query: '', latitude: -37.8136, longitude: 144.9631, radiusMeters: 20_000,
    requestedDateTime: selected, availabilityMinutes: 120,
    destinationTimeZone: 'Australia/Melbourne', timeMode: 'FUTURE', maxCandidates: 20,
  });
  assert.equal(normalized[0]?.attendanceMode, 'FIXED_START');
});

test('future event provider window starts at the selected availability time', async () => {
  const edge = await readFile(resolve(directory, '../supabase/functions/discover-events/index.ts'), 'utf8');
  assert.match(edge, /value\.timeMode === 'NOW'[\s\S]*requestedTime - value\.nowWindowMinutes[\s\S]*: requestedTime/);
  assert.match(edge, /startDateTime: ticketmasterDateTime\(searchStart\)/);
  assert.match(edge, /endDateTime: ticketmasterDateTime\(end\)/);
});

test('NOW place remains eligible without periods while FUTURE stays strict', () => {
  const noHours = { ...place('open-now'), isOpen: true };
  const openAtEight = place('open-at-eight', [{
    open: { day: 3, hour: 17, minute: 0 },
    close: { day: 3, hour: 23, minute: 0 },
  }]);
  const closedAtEight = place('closed-at-eight', [{
    open: { day: 3, hour: 9, minute: 0 },
    close: { day: 3, hour: 17, minute: 0 },
  }]);
  assert.deepEqual(applyHardFilters([noHours], recommendationContext('NOW', selected, 'Australia/Melbourne')), [noHours]);
  assert.deepEqual(applyHardFilters([openAtEight], recommendationContext('FUTURE', selected, 'Australia/Melbourne')), [openAtEight]);
  assert.deepEqual(applyHardFilters([closedAtEight, noHours], recommendationContext('FUTURE', selected, 'Australia/Melbourne')), []);
});

test('future provider diagnostics distinguish one unknown venue from a universal contract mismatch', () => {
  const single = createDiscoveryEligibilityDiagnostics({
    candidates: [place('unknown')], timeMode: 'FUTURE', requestedDateTime: selected,
    timeZone: 'Australia/Melbourne', availabilityMinutes: 120, query: '',
    providerHealth: 'HEALTHY', eligibleCount: 0, now: beforeSelected,
  });
  assert.equal(single.providerDataIncomplete, false);
  assert.equal(single.zeroReason, 'UNKNOWN_FUTURE_HOURS');

  const fullPage = Array.from(
    { length: 20 },
    (_, index) => place(`missing-contract-${index}`),
  );
  const incomplete = createDiscoveryEligibilityDiagnostics({
    candidates: fullPage, timeMode: 'FUTURE', requestedDateTime: selected,
    timeZone: 'Australia/Melbourne', availabilityMinutes: 120, query: '',
    providerHealth: 'HEALTHY', eligibleCount: 0, now: beforeSelected,
  });
  assert.equal(FUTURE_HOURS_CONTRACT_SAMPLE_MINIMUM, 10);
  assert.equal(incomplete.providerRawCount, 20);
  assert.equal(incomplete.providerCandidatesWithHours, 0);
  assert.equal(incomplete.futureUnknownHoursCount, 20);
  assert.equal(incomplete.providerDataIncomplete, true);
  assert.equal(incomplete.providerIssueCode, 'PROVIDER_DATA_INCOMPLETE');
  assert.equal(incomplete.zeroReason, 'PROVIDER_INCOMPLETE');
});

test('diagnostics count closed, open, already-started, and eligible events without location data', () => {
  const candidates = [
    place('open', [{ open: { day: 3, hour: 17, minute: 0 }, close: { day: 3, hour: 23, minute: 0 } }]),
    place('closed', [{ open: { day: 3, hour: 9, minute: 0 }, close: { day: 3, hour: 17, minute: 0 } }]),
    scheduledEvent('started', '2026-08-26T09:30:00.000Z'),
    scheduledEvent('eligible-event', '2026-08-26T10:30:00.000Z'),
  ];
  const diagnostics = createDiscoveryEligibilityDiagnostics({
    candidates, timeMode: 'FUTURE', requestedDateTime: selected,
    timeZone: 'Australia/Melbourne', availabilityMinutes: 120, query: '',
    providerHealth: 'HEALTHY', eligibleCount: 2, now: beforeSelected,
  });
  assert.equal(diagnostics.futureOpenEligibleCount, 1);
  assert.equal(diagnostics.futureClosedCount, 1);
  assert.equal(diagnostics.eventBeforeStartExcluded, 1);
  assert.equal(diagnostics.eventEligibleCount, 1);
  assert.equal(diagnostics.excludedNonExperiential, 0);
  assert.equal(diagnostics.excludedTransportInfrastructure, 0);
  assert.equal('latitude' in diagnostics, false);
  assert.equal('longitude' in diagnostics, false);
});

test('current and destination requests preserve their own coordinates, timezone, and NOW/FUTURE rules', () => {
  const base = createDefaultDiscoveryFilters(beforeSelected);
  const currentSearch = {
    mode: 'current' as const, latitude: -34.9285, longitude: 138.6007,
    label: 'Current location', timeZone: 'Australia/Adelaide', source: 'device' as const,
  };
  const destinationSearch = {
    mode: 'destination' as const, latitude: -37.8136, longitude: 144.9631,
    label: 'Melbourne, Australia', placeId: 'melbourne', timeZone: 'Australia/Melbourne', source: 'destination' as const,
  };
  const currentNow = createDoDiscoveryContext(currentSearch, '', {
    ...base, timeMode: 'NOW', requestedDateTime: beforeSelected.toISOString(),
  })!;
  const currentFuture = createDoDiscoveryContext(currentSearch, '', {
    ...base, timeMode: 'FUTURE', requestedDateTime: selected,
  })!;
  const destinationNowFilters: DiscoveryFilters = {
    ...base,
    location: { mode: 'destination', label: destinationSearch.label, latitude: destinationSearch.latitude, longitude: destinationSearch.longitude, placeId: destinationSearch.placeId, timeZone: destinationSearch.timeZone },
    timeMode: 'NOW', requestedDateTime: beforeSelected.toISOString(),
  };
  const destinationFutureFilters = { ...destinationNowFilters, timeMode: 'FUTURE' as const, requestedDateTime: selected };
  const destinationNow = createDoDiscoveryContext(destinationSearch, '', destinationNowFilters)!;
  const destinationFuture = createDoDiscoveryContext(destinationSearch, '', destinationFutureFilters)!;

  const build = (context: NonNullable<ReturnType<typeof createDoDiscoveryContext>>) =>
    buildDiscoveryProviderRequests({ context, radiusMeters: 20_000, maxCandidates: 20, availabilityMinutes: 120, nowWindowMinutes: 180 });
  const currentNowRequests = build(currentNow);
  assert.deepEqual([currentNowRequests.places.latitude, currentNowRequests.places.longitude], [-34.9285, 138.6007]);
  assert.equal(currentNowRequests.nearby.requireConfirmedOpenNow, true);
  assert.equal(translateToGoogleTextSearch(currentNowRequests.places, beforeSelected).openNow, true);
  assert.equal(build(currentFuture).nearby.requireConfirmedOpenNow, false);
  assert.equal(currentFuture.timeZone, 'Australia/Adelaide');
  assert.deepEqual([build(destinationNow).places.latitude, build(destinationNow).places.longitude], [-37.8136, 144.9631]);
  assert.equal(build(destinationNow).nearby.requireConfirmedOpenNow, true);
  assert.equal(destinationFuture.timeZone, 'Australia/Melbourne');
  assert.equal(build(destinationFuture).nearby.requireConfirmedOpenNow, false);
});

test('future search recovery widens once within the existing cap and keeps broad Surprise sources', () => {
  assert.equal(getDoProviderSearchRadiusMeters('coffee', 'NOW'), getDoSearchRadiusMeters('coffee'));
  assert.equal(getDoProviderSearchRadiusMeters('coffee', 'FUTURE'), SPONTANEOUS_CONFIG.spontaneousSearchRadiusMeters);
  assert.ok(getDoProviderSearchRadiusMeters('hike', 'FUTURE') >= SPONTANEOUS_CONFIG.spontaneousSearchRadiusMeters);
  assert.ok(getDoProviderSearchRadiusMeters('hike', 'FUTURE') <= 50_000);
  assert.equal(getPlaceDiscoveryStrategy(''), 'broad_nearby');
  assert.equal(getDiscoverySourceStrategy(''), 'events_and_places');
});

test('provider-incomplete recovery uses friendly copy instead of the genuine-zero message', async () => {
  const doScreen = await readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8');
  assert.match(doScreen, /providerContractRecovery/);
  assert.match(doScreen, /We couldn't verify opening hours for this search\. Try again shortly\./);
  assert.match(doScreen, /providerContractRecovery[\s\S]*'provider-error'/);
});

test('typed searches select only the Result Controls eligible pool', async () => {
  const doScreen = await readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8');
  assert.match(doScreen, /let balancedRecommendationCandidates = sharedEligibilityPool\.eligibleCandidates;/);
  assert.match(doScreen, /makeRecommendation\(\s*activeCandidates,/);
});

test('a rainy future city search keeps the verified indoor option instead of the excluded outdoor place', () => {
  const hours = [{ open: { day: 3, hour: 18, minute: 0 }, close: { day: 3, hour: 23, minute: 0 } }];
  const outdoor = { ...place('park', hours), primaryType: 'park', types: ['park'], tags: ['outdoors'] };
  const indoor = place('restaurant', hours);
  const context = recommendationContext('FUTURE', selected, 'Australia/Melbourne');
  const controlled = buildResultControlledPool(
    [outdoor, indoor],
    createEligibilityContextFromRecommendation(context, beforeSelected),
    { evidenceFor: () => ({
      environmentalAssessmentRequired: true,
      environmentalContext: {
        observedAt: selected, retrievedAt: beforeSelected.toISOString(),
        precipitation: 'rain', provider: 'test-weather', legalUsageStatus: 'APPROVED',
      },
    }) },
  );
  assert.deepEqual(controlled.eligibleCandidates.map(({ id }) => id), ['restaurant']);
  assert.equal(makeRecommendation(controlled.eligibleCandidates, context, () => 0.5, undefined, beforeSelected)?.place.id, 'restaurant');
});
