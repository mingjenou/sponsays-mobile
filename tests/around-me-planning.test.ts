import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildAroundMePlannedExperience,
  createPlanningWheelSelection,
  selectPlanningDate,
  selectPlanningTime,
} from '../src/features/planned/aroundMePlanning';
import {
  upsertPlannedExperience,
  listUpcomingPlannedExperiences,
  type PlannedInsertValues,
  type PlannedRow,
} from '../src/features/planned/plannedPersistenceCore';
import { getUpcomingPlannedExperiences } from '../src/features/planned/plannedLifecycle';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const place: PlaceCandidate = {
  id: 'google-place', provider: 'google_places', providerId: 'google-place', source: 'google_places_nearby_search',
  kind: 'PLACE', name: '18th Street Hot Pot', category: 'Restaurant', primaryType: 'restaurant',
  address: '100 King William Street, Adelaide', latitude: -34.928, longitude: 138.6,
  sourceUrl: 'https://maps.google.com/place', sourceName: 'Google Maps', sourceType: 'place',
  estimatedDurationMinutes: 90, tags: ['restaurant', 'food'],
};
const event: EventCandidate = {
  id: 'ticket-event', provider: 'ticketmaster', providerId: 'ticket-event', source: 'ticketmaster_discovery',
  kind: 'EVENT', name: 'Live at The Gov', category: 'Music', address: 'The Gov, Hindmarsh',
  latitude: -34.91, longitude: 138.57, tags: ['music', 'event'],
  startsAt: '2026-08-24T10:30:00.000Z', endsAt: '2026-08-24T12:30:00.000Z', timeZone: 'Australia/Adelaide',
  opportunityScarcity: 0.9, verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
};
const select = (timeZone: string, dateKey: string, timeKey: string) => {
  const now = new Date('2026-08-23T00:00:00.000Z');
  const initial = createPlanningWheelSelection(timeZone, now);
  return selectPlanningTime(selectPlanningDate(initial, dateKey, timeZone, now), timeKey, timeZone, now);
};

test('Around Me PLACE wheel maps candidate fields and Adelaide local time into a plan payload', () => {
  const selection = select('Australia/Adelaide', '2026-08-24', '19:00');
  const plan = buildAroundMePlannedExperience(place, selection, 'Australia/Adelaide', '10000000-0000-4000-8000-000000000001');
  assert.equal(selection.requestedDateTime, '2026-08-24T09:30:00.000Z');
  assert.equal(plan.id, '10000000-0000-4000-8000-000000000001');
  assert.equal(plan.recommendationId, undefined);
  assert.equal(plan.externalPlaceId, place.providerId);
  assert.equal(plan.provider, 'google_places');
  assert.equal(plan.placeName, place.name);
  assert.equal(plan.address, place.address);
  assert.equal(plan.latitude, place.latitude);
  assert.equal(plan.longitude, place.longitude);
  assert.equal(plan.sourceUrl, undefined);
  assert.equal(plan.timeZone, 'Australia/Adelaide');
  assert.equal(plan.plannedFor, selection.requestedDateTime);
  assert.equal(plan.status, 'planned');
});

test('London wheel resolves London local time rather than device time', () => {
  const selection = select('Europe/London', '2026-08-24', '19:00');
  assert.equal(selection.requestedDateTime, '2026-08-24T18:00:00.000Z');
});

test('Around Me wheel corrects a past Today selection to the nearest future slot', () => {
  const now = new Date('2026-08-23T07:16:00.000Z'); // 4:46 PM in Adelaide
  const initial = createPlanningWheelSelection('Australia/Adelaide', now);
  const corrected = selectPlanningTime(initial, '09:00', 'Australia/Adelaide', now);
  assert.equal(corrected.dateKey, '2026-08-23');
  assert.equal(corrected.timeKey, '17:00');
  assert.ok(Date.parse(corrected.requestedDateTime) > now.getTime());
});

test('Around Me EVENT planning uses its verified schedule instead of wheel time', () => {
  const arbitraryWheel = select('Australia/Adelaide', '2026-08-25', '21:00');
  const plan = buildAroundMePlannedExperience(event, arbitraryWheel, 'Australia/Adelaide', '20000000-0000-4000-8000-000000000002');
  assert.equal(plan.plannedFor, event.startsAt);
  assert.equal(plan.endsAt, event.endsAt);
  assert.equal(plan.timeZone, event.timeZone);
  assert.notEqual(plan.plannedFor, arbitraryWheel.requestedDateTime);
});

test('mock authenticated persistence is idempotent and lists only future planned rows ascending', async () => {
  const rows = new Map<string, PlannedRow>();
  const gateway = {
    upsert: async (values: PlannedInsertValues) => {
      const row: PlannedRow = { ...values, created_at: '2026-08-23T00:00:00.000Z', updated_at: '2026-08-23T00:00:00.000Z' };
      rows.set(row.id, row);
      return { data: row, error: null };
    },
    listUpcoming: async (userId: string, nowIso: string) => ({
      data: [...rows.values()]
        .filter((row) => row.user_id === userId && row.status === 'planned' && row.planned_for >= nowIso)
        .sort((left, right) => left.planned_for.localeCompare(right.planned_for)),
      error: null,
    }),
  };
  const later = buildAroundMePlannedExperience(place, select('Australia/Adelaide', '2026-08-25', '19:00'), 'Australia/Adelaide', '30000000-0000-4000-8000-000000000003');
  const sooner = buildAroundMePlannedExperience(place, select('Australia/Adelaide', '2026-08-24', '19:00'), 'Australia/Adelaide', '40000000-0000-4000-8000-000000000004');
  await upsertPlannedExperience(later, 'user-1', gateway);
  await upsertPlannedExperience(sooner, 'user-1', gateway);
  await upsertPlannedExperience(sooner, 'user-1', gateway);
  assert.equal(rows.size, 2, 'retrying a stable plan ID must not duplicate the row');

  const listed = await listUpcomingPlannedExperiences('user-1', new Date('2026-08-23T00:00:00.000Z'), gateway);
  assert.deepEqual(listed.data?.map((plan) => plan.id), [sooner.id, later.id]);
  assert.deepEqual(getUpcomingPlannedExperiences(listed.data ?? [], new Date('2026-08-23T00:00:00.000Z')).map((plan) => plan.id), [sooner.id, later.id]);
});

test('Discovery and Around Me reuse one accessible paired wheel component', async () => {
  const [around, filters, wheel] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/DiscoveryFilterModal.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/components/pickers/DateTimeWheelPicker.tsx'), 'utf8'),
  ]);
  assert.match(around, /<DateTimeWheelPicker/);
  assert.match(filters, /<DateTimeWheelPicker/);
  assert.match(wheel, /accessibilityRole="adjustable"/);
  assert.match(wheel, /accessibilityValue=\{\{ text: selected\.accessibilityLabel \}\}/);
  assert.match(wheel, /DATE_TIME_WHEEL_ROW_HEIGHT = 36/);
  assert.match(wheel, /DATE_TIME_WHEEL_VISIBLE_ROWS = 3/);
  assert.match(wheel, /WHEEL_VERTICAL_PADDING = DATE_TIME_WHEEL_ROW_HEIGHT;/);
});

test('Me exposes Planned and the signed-in service enforces active ascending query semantics', async () => {
  const [me, service, planned, around, acquisition] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/planned/plannedService.ts'), 'utf8'),
    readFile(resolve(directory, '../app/planned/index.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/discovery/aroundMeAcquisition.ts'), 'utf8'),
  ]);
  assert.match(me, /accessibilityLabel="View Planned experiences"[\s\S]*router\.push\('\/planned'\)/);
  assert.match(service, /\.eq\('status', 'planned'\)[\s\S]*\.gte\('planned_for', nowIso\)[\s\S]*\.order\('planned_for', \{ ascending: true \}\)/);
  assert.match(service, /\.upsert\(values, \{ onConflict: 'id' \}\)/);
  assert.match(around, /acquireAroundMeViewport\(\{/);
  assert.match(acquisition, /resolveTimeZone\(viewport\.latitude, viewport\.longitude\)[\s\S]*selectMapViewportTimeZone/);
  assert.match(around, /saveInFlight\.current/);
  assert.match(around, /This will save to your private Planned list/);
  assert.doesNotMatch(around, /demo/i);
  assert.match(planned, /getPlannedExperienceAction/);
  assert.match(planned, /plan\.address \?\? plan\.category/);
});
