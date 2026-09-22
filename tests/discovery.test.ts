import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  createDiscoveryIntent,
  formatDiscoveryFilterSummary,
  mapDiscoveryFiltersToConstraints,
  mapDiscoveryFiltersToSessionFields,
} from '@/src/features/discovery/intent';
import { DEFAULT_DISCOVERY_FILTERS } from '@/src/features/discovery/options';
import { buildDiscoveryCacheKey } from '@/src/features/discovery/cacheKey';
import {
  buildLocalDateTimeIso,
  createDateOptions,
  createDefaultRequestedDateTime,
  createTimeOptions,
  ensureRequestedDateTimeIsFuture,
  getRollingTimeMiddleIndex,
  getLocalDateKey,
  getLocalTimeKey,
  getNearestFutureHalfHour,
  isLocalDateTimeBeforeNextSlot,
  normalizeRollingTimeIndex,
  ROLLING_TIME_CYCLE_COUNT,
  replaceRequestedDate,
  replaceRequestedTime,
  TIME_OPTION_COUNT,
} from '@/src/features/discovery/when';
import type { DiscoveryFilters } from '@/src/features/discovery/types';
import { getNearestFutureSelection } from '@/src/features/discovery/zonedWhen';
import { MAX_REPLACEMENTS_PER_SESSION } from '@/src/constants/recommendations';
import {
  makeRecommendation,
  normalizeLegacySpontaneityMode,
  type RecommendationContext,
} from '@/src/features/recommendations/engine';
import { ADELAIDE_PLACES } from '@/src/mocks/places';

const flexibleFilters: DiscoveryFilters = {
  ...DEFAULT_DISCOVERY_FILTERS,
  timeMode: 'FUTURE',
  requestedLocalDate: '2026-08-23',
  requestedLocalTime: '19:00',
  requestedDateTime: '2026-08-23T09:30:00.000Z',
  budget: 'flexible',
  partySize: 'two',
};

const DETERMINISTIC_RANDOM_VALUES = [0, 0.35, 0.999] as const;

const contextFor = (
  query: string,
  rejectedPlaceIds: string[] = [],
  filters: DiscoveryFilters = flexibleFilters,
): RecommendationContext => {
  const constraints = mapDiscoveryFiltersToConstraints(filters);
  return {
    discoveryIntent: createDiscoveryIntent(query, filters),
    interests: [],
    maximumDistanceKm: 15,
    requestedDateTime: constraints.requestedDateTime,
    partySize: constraints.partySize,
    rejectedPlaceIds,
  };
};

test('empty search is valid and still produces one recommendation', () => {
  const context = contextFor('');
  assert.equal(context.discoveryIntent.normalizedQuery, '');
  assert.ok(makeRecommendation(ADELAIDE_PLACES, context, () => 0.25));
});

test('DiscoveryIntent preserves raw query and normalizes only its matching form', () => {
  const intent = createDiscoveryIntent('  Vegetarian   Food  ', DEFAULT_DISCOVERY_FILTERS);
  assert.equal(intent.rawQuery, '  Vegetarian   Food  ');
  assert.equal(intent.normalizedQuery, 'vegetarian food');
});

test('request-framed exact full names retain precedence across sampling', () => {
  for (const [query, expectedId] of [
    ['visit Adelaide Himeji Garden', 'himeji-garden'],
    ['visit Adelaide Botanic Garden', 'botanic-garden'],
    ['visit Adelaide Central Market', 'central-market'],
  ] as const) {
    for (const random of DETERMINISTIC_RANDOM_VALUES) {
      const result = makeRecommendation(ADELAIDE_PLACES, contextFor(query), () => random);
      assert.equal(result?.place.id, expectedId, `${query} at random ${random}`);
    }
  }
});

test('six supported negation prefixes never silently substitute for a named place', () => {
  for (const prefix of ['anything but', 'avoid', 'except', 'no', 'not', 'without']) {
    const query = `${prefix} visit Adelaide Central Market`;
    assert.equal(makeRecommendation(ADELAIDE_PLACES, contextFor(query), () => 0), undefined, query);
  }
});

test('When, Budget and Who filters map to typed constraints and summary copy', () => {
  const requestedDateTime = buildLocalDateTimeIso('2026-08-24', '19:00');
  const filters: DiscoveryFilters = {
    ...DEFAULT_DISCOVERY_FILTERS,
    timeMode: 'FUTURE',
    requestedLocalDate: '2026-08-24',
    requestedLocalTime: '19:00',
    requestedDateTime,
    budget: '$$',
    partySize: 'two',
  };
  assert.deepEqual(mapDiscoveryFiltersToConstraints(filters), {
    requestedDateTime,
    maximumPriceLevel: 2,
    partySize: 'two',
    age: 'any',
  });
  assert.equal(
    formatDiscoveryFilterSummary(filters, new Date(2026, 7, 22, 12)),
    'Mon 24 Aug · 7:00 PM · Nearby · Flexible · $$ · 2 people',
  );
  assert.deepEqual(mapDiscoveryFiltersToSessionFields(filters, 15), {
    mood: null,
    socialContext: null,
    budget: '$$',
    availableMinutes: null,
    requestedDateTime,
    searchLatitude: null,
    searchLongitude: null,
    searchLocationLabel: 'Current location',
    searchTimezone: DEFAULT_DISCOVERY_FILTERS.location.timeZone,
    radiusKm: 15,
  });
});

test('date and time selectors use 14 local dates and all 48 canonical half-hour times', () => {
  const now = new Date(2026, 7, 22, 16, 46, 7);
  const dates = createDateOptions(now);
  const times = createTimeOptions();
  assert.equal(dates.length, 14);
  assert.equal(dates[0]?.label, 'Today 22 Aug');
  assert.equal(dates[1]?.label, 'Tomorrow 23 Aug');
  assert.equal(dates[2]?.label, 'Mon 24 Aug');
  assert.match(dates[0]?.accessibilityLabel ?? '', /^Today, Saturday 22 August$/);
  assert.equal(times.length, 48);
  assert.equal(times.length, TIME_OPTION_COUNT);
  assert.equal(new Set(times.map(({ timeKey }) => timeKey)).size, 48);
  assert.equal(times[0]?.timeKey, '00:00');
  assert.equal(times.at(-1)?.timeKey, '23:30');
});

test('rolling time wheel repeats virtual cycles while normalizing to canonical HH:mm values', async () => {
  const times = createTimeOptions();
  const virtualCount = times.length * ROLLING_TIME_CYCLE_COUNT;
  for (let index = 0; index < virtualCount; index += 1) {
    const canonical = times[normalizeRollingTimeIndex(index, times.length)];
    assert.match(canonical?.timeKey ?? '', /^\d{2}:\d{2}$/);
  }
  assert.equal(getRollingTimeMiddleIndex(3, times.length), times.length * 2 + 3);
  const wheel = await readFile(resolve(dirname(fileURLToPath(import.meta.url)), '../src/components/pickers/DateTimeWheelPicker.tsx'), 'utf8');
  assert.match(wheel, /accessibilityLabel="Time" circular/);
  assert.match(wheel, /ROLLING_TIME_CYCLE_COUNT/);
  assert.match(wheel, /normalizeRollingTimeIndex/);
});

test('all-day nearest-half-hour defaults work at 1 AM and roll the date at midnight', () => {
  const early = getNearestFutureHalfHour(new Date(2026, 7, 22, 1, 12));
  assert.equal(getLocalTimeKey(early), '01:30');
  const midnight = getNearestFutureHalfHour(new Date(2026, 7, 22, 23, 50));
  assert.equal(getLocalDateKey(midnight), '2026-08-23');
  assert.equal(getLocalTimeKey(midnight), '00:00');

  const adelaideEarly = getNearestFutureSelection(
    'Australia/Adelaide',
    new Date('2030-08-19T15:42:00.000Z'),
  );
  assert.equal(adelaideEarly.dateKey, '2030-08-20');
  assert.equal(adelaideEarly.timeKey, '01:30');
  const adelaideMidnight = getNearestFutureSelection(
    'Australia/Adelaide',
    new Date('2030-08-20T14:20:00.000Z'),
  );
  assert.equal(adelaideMidnight.dateKey, '2030-08-21');
  assert.equal(adelaideMidnight.timeKey, '00:00');
});

test('selected local date and time map to one canonical ISO datetime', () => {
  const requestedDateTime = buildLocalDateTimeIso('2026-08-24', '19:30');
  const selected = new Date(requestedDateTime);
  assert.equal(getLocalDateKey(selected), '2026-08-24');
  assert.equal(getLocalTimeKey(selected), '19:30');
  assert.equal(selected.toISOString(), requestedDateTime);
});

test('date and time wheel changes preserve the other local datetime component', () => {
  const now = new Date(2026, 7, 22, 10);
  const initial = buildLocalDateTimeIso('2026-08-23', '19:30');
  const dateChanged = replaceRequestedDate(initial, '2026-08-24', now);
  assert.equal(getLocalDateKey(new Date(dateChanged)), '2026-08-24');
  assert.equal(getLocalTimeKey(new Date(dateChanged)), '19:30');

  const timeChanged = replaceRequestedTime(dateChanged, '20:00', now);
  assert.equal(getLocalDateKey(new Date(timeChanged)), '2026-08-24');
  assert.equal(getLocalTimeKey(new Date(timeChanged)), '20:00');
});

test('past Today times cannot be committed and switching back to Today corrects the time', () => {
  const now = new Date(2026, 7, 22, 16, 46, 7);
  const todayKey = getLocalDateKey(now);
  assert.equal(isLocalDateTimeBeforeNextSlot(todayKey, '16:30', now), true);
  assert.equal(isLocalDateTimeBeforeNextSlot(todayKey, '17:00', now), false);

  const todayEvening = buildLocalDateTimeIso(todayKey, '18:00');
  const correctedTime = replaceRequestedTime(todayEvening, '09:00', now);
  assert.equal(getLocalDateKey(new Date(correctedTime)), todayKey);
  assert.equal(getLocalTimeKey(new Date(correctedTime)), '17:00');

  const tomorrowMorning = buildLocalDateTimeIso('2026-08-23', '09:00');
  const correctedDate = replaceRequestedDate(tomorrowMorning, todayKey, now);
  assert.equal(getLocalDateKey(new Date(correctedDate)), todayKey);
  assert.equal(getLocalTimeKey(new Date(correctedDate)), '17:00');
  assert.equal(ensureRequestedDateTimeIsFuture(correctedDate, now), correctedDate);
});

test('default requested time is the nearest future half hour and rolls late nights forward', () => {
  const afternoon = new Date(2026, 7, 22, 16, 46, 7);
  const rounded = getNearestFutureHalfHour(afternoon);
  assert.equal(getLocalDateKey(rounded), getLocalDateKey(afternoon));
  assert.equal(getLocalTimeKey(rounded), '17:00');
  assert.ok(new Date(createDefaultRequestedDateTime(afternoon)).getTime() > afternoon.getTime());

  const late = new Date(2026, 7, 22, 23, 45);
  const rolled = getNearestFutureHalfHour(late);
  assert.equal(getLocalTimeKey(rolled), '00:00');
  assert.notEqual(getLocalDateKey(rolled), getLocalDateKey(late));
});

test('material discovery inputs produce distinct candidate-pool cache keys', () => {
  const base = {
    authIdentity: 'user-1',
    query: ' Vegetarian   Food ',
    filters: flexibleFilters,
    radiusKm: 15,
    location: { latitude: -34.9285, longitude: 138.6007 },
  };
  const key = buildDiscoveryCacheKey(base);
  assert.equal(key, buildDiscoveryCacheKey({ ...base, query: 'vegetarian food' }));
  assert.notEqual(key, buildDiscoveryCacheKey({ ...base, query: 'Hike' }));
  assert.notEqual(key, buildDiscoveryCacheKey({ ...base, filters: { ...flexibleFilters, requestedDateTime: '2026-08-24T10:00:00.000Z' } }));
  assert.notEqual(key, buildDiscoveryCacheKey({ ...base, filters: { ...flexibleFilters, budget: '$$' } }));
  assert.notEqual(key, buildDiscoveryCacheKey({ ...base, filters: { ...flexibleFilters, partySize: 'solo' } }));
  assert.notEqual(key, buildDiscoveryCacheKey({ ...base, filters: { ...flexibleFilters, age: 'kids' } }));
  assert.notEqual(key, buildDiscoveryCacheKey({ ...base, radiusKm: 10 }));
  assert.notEqual(key, buildDiscoveryCacheKey({ ...base, authIdentity: null }));
  assert.notEqual(key, buildDiscoveryCacheKey({ ...base, location: { latitude: -35, longitude: 138.6 } }));
});

test('eight replacements can produce nine distinct recommendations before exhaustion', () => {
  assert.equal(MAX_REPLACEMENTS_PER_SESSION, 8);
  const candidates = Array.from({ length: MAX_REPLACEMENTS_PER_SESSION + 1 }, (_, index) => ({
    id: `place-${index + 1}`,
    provider: 'mock' as const,
    providerId: `place-${index + 1}`,
    source: 'mock' as const,
    name: `Place ${index + 1}`,
    latitude: -34.9,
    longitude: 138.6,
    distanceKm: 2,
    isOpen: true,
    tags: ['culture'],
  }));
  const rejected: string[] = [];
  for (let resultNumber = 1; resultNumber <= MAX_REPLACEMENTS_PER_SESSION + 1; resultNumber += 1) {
    const result = makeRecommendation(candidates, contextFor('', rejected), () => 0);
    assert.ok(result);
    assert.ok(!rejected.includes(result.place.id));
    rejected.push(result.place.id);
  }
  assert.equal(new Set(rejected).size, 9);
  assert.equal(makeRecommendation(candidates, contextFor('', rejected), () => 0), undefined);
});

test('the engine generates without a user mode and tolerates legacy values', () => {
  assert.ok(makeRecommendation(ADELAIDE_PLACES, contextFor('Coffee'), () => 0));
  for (const legacy of ['safe', 'spontaneous', 'chaos', null]) {
    assert.equal(normalizeLegacySpontaneityMode(legacy), 'spontaneous');
  }
});

test('controlled variation can choose different reasonable candidates for the same request', () => {
  const context = contextFor('');
  const first = makeRecommendation(ADELAIDE_PLACES, context, () => 0);
  const second = makeRecommendation(ADELAIDE_PLACES, context, () => 0.999);
  assert.ok(first);
  assert.ok(second);
  assert.notEqual(first.place.id, second.place.id);
});

test('a rejected recommendation cannot immediately return in the same session', () => {
  const first = makeRecommendation(ADELAIDE_PLACES, contextFor('Hike'), () => 0);
  assert.ok(first);
  const replacement = makeRecommendation(
    ADELAIDE_PLACES,
    contextFor('Hike', [first.place.id]),
    () => 0,
  );
  assert.ok(replacement);
  assert.notEqual(replacement.place.id, first.place.id);
});

test('Hike prefers candidates supported by outdoor or walking metadata', () => {
  for (const random of [0, 0.35, 0.999]) {
    const result = makeRecommendation(ADELAIDE_PLACES, contextFor('Hike'), () => random);
    assert.ok(result);
    assert.ok(result.place.tags.some((tag) => ['outdoors', 'walking', 'adventure'].includes(tag)));
  }
});

test('Vegetarian Food prefers candidates with supported vegetarian food metadata', () => {
  for (const random of [0, 0.35, 0.999]) {
    const result = makeRecommendation(
      ADELAIDE_PLACES,
      contextFor('Vegetarian Food'),
      () => random,
    );
    assert.ok(result);
    assert.ok(result.place.tags.includes('vegetarian'));
    assert.ok(result.place.tags.includes('food'));
  }
});

test('Live Music falls back to appropriate existing culture, entertainment or nightlife metadata', () => {
  const result = makeRecommendation(ADELAIDE_PLACES, contextFor('Live Music'), () => 0);
  assert.ok(result);
  assert.ok(
    result.place.tags.some((tag) => ['culture', 'entertainment', 'nightlife'].includes(tag)),
  );
});

test('session filter overrides do not mutate saved preference defaults', () => {
  const savedDefaults = { ...DEFAULT_DISCOVERY_FILTERS };
  const sessionFilters: DiscoveryFilters = { ...savedDefaults, budget: 'free' };
  createDiscoveryIntent('Something outdoors', sessionFilters);
  assert.equal(savedDefaults.budget, 'flexible');
  assert.equal(sessionFilters.budget, 'free');
});

test('Do, onboarding, Me and Settings expose no spontaneity selector', async () => {
  const testDirectory = dirname(fileURLToPath(import.meta.url));
  const sources = await Promise.all([
    readFile(resolve(testDirectory, '../app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(testDirectory, '../app/(auth)/onboarding.tsx'), 'utf8'),
    readFile(resolve(testDirectory, '../app/(tabs)/me.tsx'), 'utf8'),
    readFile(resolve(testDirectory, '../app/settings/index.tsx'), 'utf8'),
  ]);
  for (const source of sources) {
    assert.doesNotMatch(
      source,
      /ModeSelector|PREFERRED SPONTANEITY|How spontaneous\?|Chaos mode|Safe mode|label:\s*['"]Spontaneity['"]/,
    );
  }
});

test('the visible discovery CTA is exactly SponSays and filter editing remains staged', async () => {
  const testDirectory = dirname(fileURLToPath(import.meta.url));
  const [doScreen, aroundMe, modal, wheel] = await Promise.all([
    readFile(resolve(testDirectory, '../app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(testDirectory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(testDirectory, '../src/features/discovery/DiscoveryFilterModal.tsx'), 'utf8'),
    readFile(resolve(testDirectory, '../src/components/pickers/DateTimeWheelPicker.tsx'), 'utf8'),
  ]);
  assert.match(doScreen, /label="SponSays"/);
  assert.doesNotMatch(aroundMe, /label="SponSays"/);
  assert.doesNotMatch(`${doScreen}\n${aroundMe}`, /SPONSAYS? ME(?: ✦)?/i);
  assert.match(modal, /if \(!visible\) \{[\s\S]*return;[\s\S]*createDiscoveryFilterDraft\(filters\)/);
  assert.match(modal, /const applyDraft = \(\) => \{[\s\S]*onApply\(commitDiscoveryFilterDraft\(/);
  assert.match(modal, /applyLabel = 'APPLY'/);
  assert.match(modal, /label=\{applyLabel\}[\s\S]*onPress=\{applyDraft\}/);
  assert.match(modal, /label="Cancel" onPress=\{onClose\}/);
  assert.match(modal, /label="Now"/);
  assert.doesNotMatch(modal, /WHEN_OPTIONS|Tonight/);
  assert.doesNotMatch(modal, /DateSlider|TimeSlider|horizontal/);
  assert.match(modal, /DateTimeWheelPicker/);
  assert.match(wheel, /snapToInterval=\{DATE_TIME_WHEEL_ROW_HEIGHT\}/);
  assert.match(wheel, /onScrollEndDrag=\{settleAfterDrag\}/);
  assert.match(wheel, /onMomentumScrollBegin=\{clearDragSettle\}/);
  assert.match(wheel, /onMomentumScrollEnd=\{settleSelection\}/);
  assert.match(wheel, /accessibilityRole="adjustable"/);
  assert.match(doScreen, /onChangeText=\{\(nextQuery\) => \{[\s\S]*invalidateDiscoverySession\(\)/);
  assert.match(doScreen, /onApply=\{\(nextFilters\) => \{[\s\S]*invalidateDiscoverySession\(nextFilters\.location\)/);
});
