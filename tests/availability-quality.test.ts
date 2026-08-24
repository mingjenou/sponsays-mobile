import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import {
  AVAILABILITY_OPTIONS,
  createDefaultDiscoveryFilters,
  normalizeDiscoveryAvailability,
} from '../src/features/discovery/options';
import {
  isExplorationSuitable,
  isNonExperientialPlace,
} from '../src/features/discovery/explorationSuitability';
import {
  getPlaceOpeningStatusAt,
  isPlaceOpenAt,
} from '../src/features/discovery/placeAvailability';
import { resolveZonedDateTime } from '../src/features/discovery/zonedWhen';
import { getCandidateAction } from '../src/features/recommendations/candidateAction';
import { getCandidateDescription } from '../src/features/recommendations/candidateDescription';
import { applyHardFilters } from '../src/features/recommendations/engine/filters';
import type { RecommendationContext } from '../src/features/recommendations/engine/types';
import type {
  EventCandidate,
  PlaceCandidate,
  PlaceOpeningHoursPeriod,
} from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const melbourneTimeZone = 'Australia/Melbourne';
const requestedAtEight = resolveZonedDateTime('2030-08-20', '20:00', melbourneTimeZone);
const tuesdayHours = (closingHour: number): PlaceOpeningHoursPeriod[] => [{
  open: { day: 2, hour: 10, minute: 0 },
  close: { day: 2, hour: closingHour, minute: 0 },
}];

const place = (id: string, overrides: Partial<PlaceCandidate> = {}): PlaceCandidate => ({
  id,
  provider: 'google_places',
  providerId: id,
  source: 'google_places_text_search',
  kind: 'PLACE',
  name: id,
  primaryType: 'tourist_attraction',
  types: ['tourist_attraction'],
  category: 'Attraction',
  latitude: -37.8136,
  longitude: 144.9631,
  distanceKm: 1,
  tags: [],
  ...overrides,
});

const futureContext = (availableMinutes?: number): RecommendationContext => {
  const filters = {
    ...createDefaultDiscoveryFilters(new Date('2030-08-20T00:00:00Z')),
    timeMode: 'FUTURE' as const,
    requestedLocalDate: '2030-08-20',
    requestedLocalTime: '20:00',
    requestedDateTime: requestedAtEight,
  };
  return {
    discoveryIntent: createDiscoveryIntent('', filters),
    interests: [],
    maximumDistanceKm: 20,
    requestedDateTime: requestedAtEight,
    timeMode: 'FUTURE',
    timeZone: melbourneTimeZone,
    partySize: 'two',
    rejectedPlaceIds: [],
    ...(availableMinutes === undefined ? {} : { availableMinutes }),
  };
};

test('NGV-style venue closed at 8 PM is excluded while an 11 PM venue is eligible', () => {
  const ngv = place('National Gallery of Victoria', { primaryType: 'art_gallery', types: ['art_gallery'], regularOpeningPeriods: tuesdayHours(17) });
  const lateVenue = place('Late Gallery', { primaryType: 'art_gallery', types: ['art_gallery'], regularOpeningPeriods: tuesdayHours(23) });
  assert.equal(getPlaceOpeningStatusAt(ngv, requestedAtEight, melbourneTimeZone), 'CLOSED');
  assert.equal(getPlaceOpeningStatusAt(lateVenue, requestedAtEight, melbourneTimeZone), 'OPEN');
  assert.deepEqual(applyHardFilters([ngv, lateVenue], futureContext()).map(({ id }) => id), ['Late Gallery']);
});

test('future places with missing opening evidence are unknown and strictly excluded', () => {
  const unknown = place('Unknown Hours');
  assert.equal(getPlaceOpeningStatusAt(unknown, requestedAtEight, melbourneTimeZone), 'UNKNOWN');
  assert.deepEqual(applyHardFilters([unknown], futureContext()), []);
});

test('overnight, multiple-period, 24-hour, and closed-day schedules resolve in local time', () => {
  const overnight = place('Overnight Bar', {
    primaryType: 'bar', types: ['bar'],
    regularOpeningPeriods: [{ open: { day: 5, hour: 17, minute: 0 }, close: { day: 6, hour: 1, minute: 0 } }],
  });
  assert.equal(isPlaceOpenAt(overnight, resolveZonedDateTime('2030-08-23', '23:30', melbourneTimeZone), melbourneTimeZone), true);
  assert.equal(isPlaceOpenAt(overnight, resolveZonedDateTime('2030-08-24', '02:00', melbourneTimeZone), melbourneTimeZone), false);

  const splitDay = place('Split Day', {
    regularOpeningPeriods: [
      { open: { day: 2, hour: 8, minute: 0 }, close: { day: 2, hour: 11, minute: 0 } },
      { open: { day: 2, hour: 18, minute: 0 }, close: { day: 2, hour: 22, minute: 0 } },
    ],
  });
  assert.equal(isPlaceOpenAt(splitDay, requestedAtEight, melbourneTimeZone), true);
  assert.equal(isPlaceOpenAt(splitDay, resolveZonedDateTime('2030-08-20', '15:00', melbourneTimeZone), melbourneTimeZone), false);

  assert.equal(isPlaceOpenAt(place('Always', { regularOpeningPeriods: [{ open: { day: 0, hour: 0, minute: 0 } }] }), requestedAtEight, melbourneTimeZone), true);
  assert.equal(isPlaceOpenAt(place('Closed Tuesday', { regularOpeningPeriods: tuesdayHours(17) }), resolveZonedDateTime('2030-08-21', '12:00', melbourneTimeZone), melbourneTimeZone), false);
});

test('date-specific current hours override regular hours on a provider special day', () => {
  const specialClosed = place('Special Closure', {
    regularOpeningPeriods: tuesdayHours(23),
    currentOpeningSpecialDays: [{ year: 2030, month: 8, day: 20 }],
    currentOpeningPeriods: [],
  });
  const specialOpen = place('Special Opening', {
    regularOpeningPeriods: tuesdayHours(17),
    currentOpeningSpecialDays: [{ year: 2030, month: 8, day: 20 }],
    currentOpeningPeriods: [{
      open: { day: 2, hour: 19, minute: 0, date: { year: 2030, month: 8, day: 20 } },
      close: { day: 2, hour: 22, minute: 0, date: { year: 2030, month: 8, day: 20 } },
    }],
  });
  assert.equal(getPlaceOpeningStatusAt(specialClosed, requestedAtEight, melbourneTimeZone), 'CLOSED');
  assert.equal(getPlaceOpeningStatusAt(specialOpen, requestedAtEight, melbourneTimeZone), 'OPEN');
});

test('verified event schedule remains eligible independently of venue opening hours', () => {
  const event: EventCandidate = {
    id: 'event', provider: 'ticketmaster', providerId: 'event', source: 'ticketmaster_discovery',
    kind: 'EVENT', name: 'Comedy at Eight', category: 'Comedy', latitude: -37.81, longitude: 144.96,
    distanceKm: 1, tags: ['event'], startsAt: requestedAtEight,
    endsAt: new Date(Date.parse(requestedAtEight) + 90 * 60_000).toISOString(),
    timeZone: melbourneTimeZone, eventStatus: 'onsale', isOpen: false,
    opportunityScarcity: 0.8,
    verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
  };
  assert.deepEqual(applyHardFilters([event], futureContext(120)).map(({ id }) => id), ['event']);
  assert.match(getCandidateDescription(event), /Tuesday|8:00|Comedy/i);
});

test('Empty Surprise excludes supermarkets but keeps a verified experiential night market', () => {
  const supermarket = place('Woolworths', {
    primaryType: 'supermarket', types: ['supermarket', 'grocery_store'], category: 'Food', tags: ['food'],
  });
  const nightMarket = place('Night Market', {
    primaryType: 'market', types: ['market', 'tourist_attraction'], regularOpeningPeriods: tuesdayHours(23),
  });
  assert.equal(isNonExperientialPlace(supermarket), true);
  assert.equal(isExplorationSuitable(supermarket, ''), false);
  assert.equal(isExplorationSuitable(nightMarket, ''), true);
  assert.equal(getCandidateAction(supermarket), 'Explore this place.');
  assert.notEqual(getCandidateAction(supermarket), 'Try a meal here.');
  assert.deepEqual(applyHardFilters([supermarket, nightMarket], futureContext()).map(({ id }) => id), ['Night Market']);
});

test('Available For contains duration-only values, defaults Flexible, and maps legacy Evening safely', () => {
  assert.deepEqual(AVAILABILITY_OPTIONS.map(({ label }) => label), ['1 hr', '2 hrs', '3 hrs', '4+ hrs', 'Flexible']);
  assert.equal(AVAILABILITY_OPTIONS.some(({ label }) => label === 'Evening'), false);
  assert.equal(createDefaultDiscoveryFilters().availability, 'flexible');
  assert.equal(normalizeDiscoveryAvailability('evening'), 'flexible');
  assert.deepEqual(applyHardFilters([
    place('One hour', { estimatedDurationMinutes: 60, regularOpeningPeriods: tuesdayHours(23) }),
    place('Three hours', { estimatedDurationMinutes: 180, regularOpeningPeriods: tuesdayHours(23) }),
  ], futureContext(60)).map(({ id }) => id), ['One hour']);
});

test('the main result card has no metadata pill row or filler time label', async () => {
  const [doScreen, legacyCard] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/components/cards/SponsayCard.tsx'), 'utf8'),
  ]);
  assert.doesNotMatch(`${doScreen}\n${legacyCard}`, /Time varies|metaRow|MetaItem|distance pill|time pill/i);
  assert.doesNotMatch(doScreen, /formatDistance|formatCandidateTime/);
});
