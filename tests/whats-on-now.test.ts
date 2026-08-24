import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { isAroundMeCandidateVisible } from '../src/features/discovery/aroundMeViewport';
import { createDiscoveryIntent, formatDiscoveryFilterSummary } from '../src/features/discovery/intent';
import { createDefaultDiscoveryFilters } from '../src/features/discovery/options';
import { validateEventProviderRequest } from '../src/features/discovery/ticketmaster';
import {
  assessWhatsOnNowCandidate,
  createWhatsOnNowTrace,
  DEFAULT_WHATS_ON_NOW_CONTROLS,
  filterWhatsOnNowCandidates,
  getDiscoveryAnalyticsDimensions,
  getEffectiveAvailabilityMinutes,
  materializeDiscoveryTime,
} from '../src/features/discovery/whatsOnNow';
import { applyHardFilters } from '../src/features/recommendations/engine/filters';
import { makeRecommendation, type RecommendationContext } from '../src/features/recommendations/engine';
import { isEventCandidate, type DiscoveryCandidate, type EventCandidate, type PlaceCandidate } from '../src/types/place';

const now = new Date('2030-08-20T08:30:00.000Z');
const directory = dirname(fileURLToPath(import.meta.url));

const place = (
  id: string,
  isOpen?: boolean,
  tags: string[] = ['activity'],
): PlaceCandidate => ({
  id,
  provider: 'google_places',
  providerId: id,
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: id,
  latitude: -34.92,
  longitude: 138.61,
  distanceKm: 1,
  ...(isOpen === undefined ? {} : { isOpen }),
  tags,
});

const event = (
  id: string,
  startsAt: string,
  endsAt?: string,
): EventCandidate => ({
  id,
  provider: 'ticketmaster',
  providerId: id,
  source: 'ticketmaster_discovery',
  kind: 'EVENT',
  name: id,
  latitude: -34.92,
  longitude: 138.61,
  distanceKm: 1,
  tags: ['event', 'live music'],
  startsAt,
  ...(endsAt ? { endsAt } : {}),
  opportunityScarcity: 0.9,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
});

const nowContext = (query = ''): RecommendationContext => {
  const filters = materializeDiscoveryTime(createDefaultDiscoveryFilters(now), now);
  return {
    discoveryIntent: createDiscoveryIntent(query, filters),
    interests: [],
    maximumDistanceKm: 15,
    availableMinutes: DEFAULT_WHATS_ON_NOW_CONTROLS.nowWindowMinutes,
    requestedDateTime: now.toISOString(),
    timeMode: 'NOW',
    timeZone: 'Australia/Adelaide',
    nowWindowMinutes: DEFAULT_WHATS_ON_NOW_CONTROLS.nowWindowMinutes,
    partySize: 'two',
    requireOpenNow: true,
    rejectedPlaceIds: [],
  };
};

test('empty query and untouched default time materialize as NOW', () => {
  const filters = createDefaultDiscoveryFilters(now);
  const materialized = materializeDiscoveryTime(filters, now);
  assert.equal(filters.timeMode, 'NOW');
  assert.equal(materialized.timeMode, 'NOW');
  assert.equal(materialized.requestedDateTime, now.toISOString());
  assert.equal(formatDiscoveryFilterSummary(materialized), 'Now · Nearby · Flexible · Flexible · 2 people');
  assert.deepEqual(getDiscoveryAnalyticsDimensions(materialized.timeMode, ''), {
    discovery_time_mode: 'NOW',
    discovery_intent_mode: 'EMPTY_SURPRISE',
  });
  assert.equal(getEffectiveAvailabilityMinutes('NOW'), 180);
  assert.equal(getEffectiveAvailabilityMinutes('NOW', 300), 180);
});

test('NOW places require confirmed open status and a usable duration', () => {
  const open = place('open-cafe', true, ['coffee', 'cafe']);
  const closed = place('closed-cafe', false, ['coffee', 'cafe']);
  const unknown = place('unknown-cafe', undefined, ['coffee', 'cafe']);
  const permanent = { ...place('gone', true), businessStatus: 'CLOSED_PERMANENTLY' };
  const tooLong = { ...place('long-activity', true), estimatedDurationMinutes: 240 };
  assert.equal(assessWhatsOnNowCandidate(open, now).state, 'OPEN_NOW');
  assert.equal(assessWhatsOnNowCandidate(closed, now).exclusionReason, 'CLOSED');
  assert.equal(assessWhatsOnNowCandidate(unknown, now).exclusionReason, 'UNKNOWN_OPEN_STATUS');
  assert.equal(assessWhatsOnNowCandidate(permanent, now).eligible, false);
  assert.equal(assessWhatsOnNowCandidate(tooLong, now).exclusionReason, 'TOO_LATE');
  assert.deepEqual(filterWhatsOnNowCandidates([open, closed, unknown, permanent, tooLong], now), [open]);
});

test('NOW events include current and soon opportunities but exclude stale or late schedules', () => {
  const current = { ...event('current', '2030-08-20T07:30:00.000Z', '2030-08-20T10:30:00.000Z'), attendanceMode: 'CONTINUOUS' as const };
  const soon = event('soon', '2030-08-20T09:15:00.000Z', '2030-08-20T11:00:00.000Z');
  const tomorrow = event('tomorrow', '2030-08-21T09:00:00.000Z', '2030-08-21T11:00:00.000Z');
  const ended = event('ended', '2030-08-20T05:00:00.000Z', '2030-08-20T08:00:00.000Z');
  const nearlyFinished = { ...event('nearly-finished', '2030-08-20T07:00:00.000Z', '2030-08-20T08:45:00.000Z'), attendanceMode: 'CONTINUOUS' as const };
  assert.equal(assessWhatsOnNowCandidate(current, now).state, 'CURRENT_EVENT');
  assert.equal(assessWhatsOnNowCandidate(soon, now).state, 'STARTING_SOON');
  assert.equal(assessWhatsOnNowCandidate(tomorrow, now).exclusionReason, 'TOO_LATE');
  assert.equal(assessWhatsOnNowCandidate(ended, now).exclusionReason, 'EXPIRED');
  assert.equal(assessWhatsOnNowCandidate(nearlyFinished, now).exclusionReason, 'NEARLY_FINISHED');
  assert.deepEqual(filterWhatsOnNowCandidates([current, soon, tomorrow, ended, nearlyFinished], now), [current, soon]);
});

test('NOW event requests include in-progress events and accept verified structured event sources', async () => {
  const request = validateEventProviderRequest({
    query: '',
    latitude: -34.92,
    longitude: 138.61,
    radiusMeters: 15_000,
    requestedDateTime: now.toISOString(),
    availabilityMinutes: 180,
    destinationTimeZone: 'Australia/Adelaide',
    timeMode: 'NOW',
    nowWindowMinutes: 180,
    maxCandidates: 20,
  });
  assert.equal(request.ok && request.value.timeMode, 'NOW');
  assert.equal(request.ok && request.value.nowWindowMinutes, 180);
  const edge = await readFile(resolve(directory, '../supabase/functions/discover-events/index.ts'), 'utf8');
  assert.match(edge, /value\.timeMode === 'NOW'[\s\S]*requestedTime - value\.nowWindowMinutes/);

  const approvedWebEvent = {
    ...event('approved-web-event', '2030-08-20T09:00:00.000Z', '2030-08-20T11:00:00.000Z'),
    provider: 'approved_web_events',
    source: 'structured_event_feed',
    sourceType: 'event_feed' as const,
  };
  assert.equal(assessWhatsOnNowCandidate(approvedWebEvent, now).eligible, true);
});

test('Do and Around Me share the same NOW eligibility decision', () => {
  const candidates: DiscoveryCandidate[] = [
    place('open', true),
    place('closed', false),
    place('unknown'),
    { ...event('current', '2030-08-20T08:00:00.000Z', '2030-08-20T10:00:00.000Z'), attendanceMode: 'CONTINUOUS' as const },
    event('soon', '2030-08-20T09:15:00.000Z', '2030-08-20T11:00:00.000Z'),
    event('expired', '2030-08-20T06:00:00.000Z', '2030-08-20T08:00:00.000Z'),
    event('outside-horizon', '2030-08-20T12:00:00.000Z', '2030-08-20T14:00:00.000Z'),
  ];
  const doIds = applyHardFilters(candidates, nowContext()).map(({ id }) => id);
  const aroundIds = candidates.filter((candidate) => isAroundMeCandidateVisible(candidate, now)).map(({ id }) => id);
  assert.deepEqual(doIds, aroundIds);
  assert.deepEqual(aroundIds, ['open', 'current', 'soon']);
});

test('typed intent narrows the NOW pool without inventing an event', () => {
  const openCafe = place('open-coffee', true, ['coffee', 'cafe', 'food']);
  const closedCafe = place('closed-coffee', false, ['coffee', 'cafe', 'food']);
  const museum = place('open-museum', true, ['museum', 'culture']);
  assert.equal(makeRecommendation([openCafe, closedCafe, museum], nowContext('coffee'), () => 0)?.place.id, 'open-coffee');

  const liveEvent = event('verified-live-event', '2030-08-20T09:15:00.000Z', '2030-08-20T11:00:00.000Z');
  const genericVenue = place('live-music-venue', true, ['live music venue', 'nightlife']);
  const eligible = applyHardFilters([liveEvent, genericVenue], nowContext('live music'));
  assert.ok(eligible.some((candidate) => candidate.id === liveEvent.id));
  assert.equal(isEventCandidate(genericVenue), false);
});

test('an explicit future selection ignores current openNow but requires verified future hours', () => {
  const filters = {
    ...createDefaultDiscoveryFilters(now),
    timeMode: 'FUTURE' as const,
    requestedLocalDate: '2030-08-21',
    requestedLocalTime: '19:00',
    requestedDateTime: '2030-08-21T09:30:00.000Z',
  };
  assert.equal(materializeDiscoveryTime(filters, now), filters);
  const context: RecommendationContext = {
    ...nowContext(),
    discoveryIntent: createDiscoveryIntent('', filters),
    requestedDateTime: filters.requestedDateTime,
    timeMode: 'FUTURE',
    requireOpenNow: false,
  };
  assert.deepEqual(
    applyHardFilters([
      place('open', true),
      place('closed', false),
      { ...place('verified-future', false), regularOpeningPeriods: [{ open: { day: 0, hour: 0, minute: 0 } }] },
    ], context).map(({ id }) => id),
    ['verified-future'],
  );
  assert.equal(getEffectiveAvailabilityMinutes('FUTURE', 300), 300);
});

test('destination NOW uses the current instant with destination-local display semantics', () => {
  const londonFilters = {
    ...createDefaultDiscoveryFilters(now),
    location: {
      mode: 'destination' as const,
      label: 'London, UK',
      latitude: 51.5074,
      longitude: -0.1278,
      placeId: 'london',
      timeZone: 'Europe/London',
    },
  };
  const londonNow = materializeDiscoveryTime(londonFilters, now);
  assert.equal(londonNow.requestedDateTime, now.toISOString());
  assert.equal(londonNow.requestedLocalDate, '2030-08-20');
  assert.equal(londonNow.requestedLocalTime, '10:00');
  assert.equal(londonNow.location.timeZone, 'Europe/London');
});

test('development trace exposes NOW window counts and analytics modes', () => {
  const candidates = [
    place('open', true),
    place('closed', false),
    { ...event('current', '2030-08-20T08:00:00.000Z', '2030-08-20T10:00:00.000Z'), attendanceMode: 'CONTINUOUS' as const },
    event('soon', '2030-08-20T09:15:00.000Z', '2030-08-20T11:00:00.000Z'),
    event('late', '2030-08-20T12:00:00.000Z', '2030-08-20T14:00:00.000Z'),
  ];
  assert.deepEqual(createWhatsOnNowTrace(candidates, 'music', now, 'soon'), {
    timeMode: 'NOW',
    intentMode: 'TYPED_INTENT',
    discovery_time_mode: 'NOW',
    discovery_intent_mode: 'TYPED_INTENT',
    nowWindowStart: '2030-08-20T08:30:00.000Z',
    nowWindowEnd: '2030-08-20T11:30:00.000Z',
    rawCandidateCount: 5,
    openNowCandidates: 1,
    currentEvents: 1,
    startingSoonEvents: 1,
    excludedClosed: 1,
    excludedUnknownOpen: 0,
    excludedExpired: 0,
    excludedNearlyFinished: 0,
    excludedAlreadyStarted: 0,
    excludedTooLate: 1,
    excludedInvalidSchedule: 0,
    eligibleCount: 3,
    selectedCandidateId: 'soon',
  });
  assert.deepEqual(getDiscoveryAnalyticsDimensions('NOW', 'music'), {
    discovery_time_mode: 'NOW',
    discovery_intent_mode: 'TYPED_INTENT',
  });
});

test('stabilization keeps zero-result, provider failure, and Deno-safe provider paths distinct', async () => {
  const [doScreen, aroundMe, discoveryService, googlePlaces, nearbyPlaces] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/discoveryService.ts'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/googlePlaces.ts'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/nearbyPlaces.ts'), 'utf8'),
  ]);
  assert.match(doScreen, /filters\.timeMode === 'NOW'[\s\S]*Nothing suitable is available right now\./);
  assert.match(doScreen, /status === 'provider-error'[\s\S]*Live discovery needs another go\./);
  assert.match(doScreen, /resolvedTimeZone:[\s\S]*providerHealth:[\s\S]*rawCandidateCount/);
  assert.match(aroundMe, /providerHealth === 'HEALTHY'[\s\S]*updateCandidates\(\[\]\)/);
  assert.match(aroundMe, /else \{[\s\S]*setMapSearchDirty\(true\)[\s\S]*setRefreshFailed\(true\)/);
  assert.doesNotMatch(aroundMe, /Some nearby discoveries could not be refreshed|Couldn't refresh nearby places|Nothing suitable is available right now/);
  assert.match(discoveryService, /candidates: \[\], health: response\.health, message: 'No live places matched that search\.'/);
  assert.doesNotMatch(`${googlePlaces}\n${nearbyPlaces}`, /from ['"]@\//);
});
