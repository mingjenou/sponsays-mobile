import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildDiscoveryCacheKey } from '../src/features/discovery/cacheKey';
import { createDoDiscoveryContext } from '../src/features/discovery/context';
import {
  changeFilterLocation,
  commitDiscoveryFilterDraft,
  createDiscoveryFilterDraft,
  CUSTOM_BUDGET_OPTIONS,
  CUSTOM_BUDGET_STEP_DOLLARS,
  getCustomFilterPills,
  mapCustomBudgetToMaximumPriceLevel,
  removeCustomAvailability,
  removeCustomDestination,
  removeCustomMaximumBudget,
  removeCustomPartyCount,
  removeCustomTime,
  selectPresetAvailability,
  setCustomAvailability,
  setCustomMaximumBudget,
  setCustomPartyCount,
} from '../src/features/discovery/customFilters';
import {
  formatDiscoveryFilterSummary,
  mapDiscoveryFiltersToConstraints,
} from '../src/features/discovery/intent';
import {
  AGE_OPTIONS,
  AVAILABILITY_OPTIONS,
  BUDGET_OPTIONS,
  createDefaultDiscoveryFilters,
  PARTY_SIZE_OPTIONS,
} from '../src/features/discovery/options';
import type { DiscoveryFilters, DiscoveryLocationSelection } from '../src/features/discovery/types';
import { buildDiscoveryProviderRequests } from '../src/features/discovery/providerRequests';
import { getEffectiveAvailabilityMinutes } from '../src/features/discovery/whatsOnNow';
import { resolveZonedDateTime } from '../src/features/discovery/zonedWhen';

const directory = dirname(fileURLToPath(import.meta.url));
const now = new Date('2030-08-20T00:00:00.000Z');
const destination: DiscoveryLocationSelection = {
  mode: 'destination',
  label: '東京都, 日本',
  latitude: 35.6762,
  longitude: 139.6503,
  placeId: 'tokyo-place',
  timeZone: 'Asia/Tokyo',
  localityLabel: '東京都',
  countryLabel: '日本',
  countryCode: 'JP',
};

const withFutureTime = (filters: DiscoveryFilters): DiscoveryFilters => ({
  ...filters,
  timeMode: 'FUTURE',
  requestedLocalDate: '2030-08-28',
  requestedLocalTime: '19:30',
  requestedDateTime: '2030-08-28T10:00:00.000Z',
});

const cacheKey = (filters: DiscoveryFilters) => buildDiscoveryCacheKey({
  authIdentity: 'user',
  query: '',
  filters,
  radiusKm: 15,
  location: null,
});

test('preset selections create no custom pill state', () => {
  const defaults = createDefaultDiscoveryFilters(now);
  assert.equal(defaults.availability, 'flexible');
  assert.equal(defaults.budget, 'flexible');
  assert.equal(defaults.partySize, 'any');
  assert.equal(defaults.age, 'any');
  assert.deepEqual(
    [AVAILABILITY_OPTIONS[0]?.label, BUDGET_OPTIONS[0]?.label, PARTY_SIZE_OPTIONS[0]?.label, AGE_OPTIONS[0]?.label],
    ['Flexible', 'Flexible', 'Any', 'Any'],
  );
  assert.deepEqual(getCustomFilterPills(defaults), {});
  const preset = selectPresetAvailability(setCustomAvailability(defaults, 45), '120');
  assert.equal(preset.customAvailabilityMinutes, undefined);
  assert.deepEqual(getCustomFilterPills(preset), {});
});

test('future time creates only a time pill and removal safely restores NOW', () => {
  const future = withFutureTime(createDefaultDiscoveryFilters(now));
  const pills = getCustomFilterPills(future);
  assert.match(pills.time ?? '', /7:30/i);
  assert.equal('date' in pills, false);
  const reset = removeCustomTime(future, now);
  assert.equal(reset.timeMode, 'NOW');
  assert.equal(getCustomFilterPills(reset).time, undefined);
  assert.ok(Date.parse(reset.requestedDateTime) >= now.getTime());
});

test('destination pill preserves Unicode and removal restores coordinate-free Current location', () => {
  const selected = changeFilterLocation(createDefaultDiscoveryFilters(now), destination, now);
  assert.equal(getCustomFilterPills(selected).destination, '東京都, 日本');
  const current = removeCustomDestination(selected, 'Australia/Adelaide', now);
  assert.deepEqual(current.location, {
    mode: 'current', label: 'Current location', timeZone: 'Australia/Adelaide',
  });
  assert.equal('latitude' in current.location, false);
  assert.equal(getCustomFilterPills(current).destination, undefined);
});

test('custom 45-minute availability is authoritative and removal restores Flexible', () => {
  const defaults = createDefaultDiscoveryFilters(now);
  const custom = setCustomAvailability(defaults, 45);
  const availableMinutes = mapDiscoveryFiltersToConstraints(custom).availableMinutes;
  assert.equal(availableMinutes, 45);
  assert.equal(getEffectiveAvailabilityMinutes('NOW', availableMinutes), 45);
  assert.equal(getEffectiveAvailabilityMinutes('FUTURE', availableMinutes), 45);
  assert.equal(getCustomFilterPills(custom).availability, '45 min');
  const removed = removeCustomAvailability(custom);
  assert.equal(removed.availability, 'flexible');
  assert.equal(removed.customAvailabilityMinutes, undefined);
});

test('custom party six maps to the large-group bucket and removal restores Any', () => {
  const custom = setCustomPartyCount(createDefaultDiscoveryFilters(now), 6);
  assert.equal(custom.partySize, 'large_group');
  assert.equal(custom.customPartyCount, 6);
  assert.equal(mapDiscoveryFiltersToConstraints(custom).partySize, 'large_group');
  assert.equal(getCustomFilterPills(custom).party, '6 people');
  const removed = removeCustomPartyCount(custom);
  assert.equal(removed.partySize, 'any');
  assert.equal(removed.customPartyCount, undefined);
});

test('custom dollar budget offers $10 steps and maps to the existing provider price boundary', () => {
  assert.equal(CUSTOM_BUDGET_OPTIONS[0]?.label, '$10');
  assert.equal(CUSTOM_BUDGET_OPTIONS.at(-1)?.label, '$200');
  assert.ok(CUSTOM_BUDGET_OPTIONS.every((option, index) =>
    option.value === (index + 1) * CUSTOM_BUDGET_STEP_DOLLARS));
  const custom = setCustomMaximumBudget(createDefaultDiscoveryFilters(now), 80);
  assert.equal(custom.customMaximumBudgetDollars, 80);
  assert.equal(mapCustomBudgetToMaximumPriceLevel(80), 2);
  assert.equal(mapDiscoveryFiltersToConstraints(custom).maximumPriceLevel, 2);
  assert.equal(getCustomFilterPills(custom).budget, 'Up to $80');
  const removed = removeCustomMaximumBudget(custom);
  assert.equal(removed.budget, 'flexible');
  assert.equal(removed.customMaximumBudgetDollars, undefined);
});

test('each custom removal leaves unrelated categories untouched', () => {
  const allCustom = setCustomMaximumBudget(
    setCustomPartyCount(
      setCustomAvailability(
        changeFilterLocation(withFutureTime(createDefaultDiscoveryFilters(now)), destination, now),
        45,
      ),
      6,
    ),
    80,
  );
  const withoutDuration = removeCustomAvailability(allCustom);
  assert.equal(withoutDuration.customPartyCount, 6);
  assert.equal(withoutDuration.customMaximumBudgetDollars, 80);
  assert.equal(withoutDuration.location.mode, 'destination');
  assert.equal(withoutDuration.timeMode, 'FUTURE');
  const withoutParty = removeCustomPartyCount(allCustom);
  assert.equal(withoutParty.customAvailabilityMinutes, 45);
  assert.equal(withoutParty.customMaximumBudgetDollars, 80);
  const withoutBudget = removeCustomMaximumBudget(allCustom);
  assert.equal(withoutBudget.customAvailabilityMinutes, 45);
  assert.equal(withoutBudget.customPartyCount, 6);
  const withoutTime = removeCustomTime(allCustom, now);
  assert.equal(withoutTime.location.mode, 'destination');
  assert.equal(withoutTime.customAvailabilityMinutes, 45);
  assert.equal(withoutTime.customMaximumBudgetDollars, 80);
  assert.equal(withoutTime.customPartyCount, 6);
  const withoutDestination = removeCustomDestination(allCustom, 'Australia/Adelaide', now);
  assert.equal(withoutDestination.timeMode, 'FUTURE');
  assert.equal(withoutDestination.customAvailabilityMinutes, 45);
  assert.equal(withoutDestination.customMaximumBudgetDollars, 80);
  assert.equal(withoutDestination.customPartyCount, 6);
});

test('draft cancellation leaves active filters unchanged while Apply commits the complete draft', () => {
  const active = createDefaultDiscoveryFilters(now);
  const draft = setCustomAvailability(createDiscoveryFilterDraft(active), 45);
  assert.equal(active.customAvailabilityMinutes, undefined);
  const cancelled = active;
  assert.equal(cancelled.customAvailabilityMinutes, undefined);
  const applied = commitDiscoveryFilterDraft(draft);
  assert.equal(applied.customAvailabilityMinutes, 45);
  assert.notEqual(applied, draft);
});

test('applying another city and future time sends that city and local instant to live providers', () => {
  const changed = changeFilterLocation(createDefaultDiscoveryFilters(now), destination, now);
  const requestedDateTime = resolveZonedDateTime('2030-08-28', '19:30', destination.timeZone);
  const applied = commitDiscoveryFilterDraft({
    ...changed,
    timeMode: 'FUTURE',
    requestedLocalDate: '2030-08-28',
    requestedLocalTime: '19:30',
    requestedDateTime,
  });
  const context = createDoDiscoveryContext({
    mode: 'destination', source: 'destination',
    latitude: destination.latitude, longitude: destination.longitude,
    label: destination.label, placeId: destination.placeId, timeZone: destination.timeZone,
  }, '', applied);
  assert.ok(context);
  const requests = buildDiscoveryProviderRequests({
    context, radiusMeters: 20_000, maxCandidates: 20,
    availabilityMinutes: 180, nowWindowMinutes: 180,
  });
  assert.equal(requestedDateTime, '2030-08-28T10:30:00.000Z');
  assert.deepEqual([requests.places.latitude, requests.places.longitude], [destination.latitude, destination.longitude]);
  assert.equal(requests.places.requestedDateTime, requestedDateTime);
  assert.equal(requests.events.destinationTimeZone, destination.timeZone);
  assert.equal(requests.events.requestedDateTime, requestedDateTime);
  assert.equal(requests.nearby.requireConfirmedOpenNow, false);
});

test('custom values participate in candidate-session identity and concise summary copy', () => {
  const defaults = createDefaultDiscoveryFilters(now);
  const duration = setCustomAvailability(defaults, 45);
  const party = setCustomPartyCount(duration, 6);
  const budget = setCustomMaximumBudget(party, 80);
  assert.notEqual(cacheKey(defaults), cacheKey(duration));
  assert.notEqual(cacheKey(duration), cacheKey(party));
  assert.notEqual(cacheKey(party), cacheKey(budget));
  assert.equal(
    formatDiscoveryFilterSummary(budget, now),
    'Now · Nearby · 45 min · Up to $80 · 6 people',
  );
});

test('filter UI uses progressive single editors, category-owned pills and accessible controls', async () => {
  const [modal, pill, valueWheel, dateTimeWheel] = await Promise.all([
    readFile(resolve(directory, '../src/features/discovery/DiscoveryFilterModal.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/components/chips/CustomFilterPill.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/components/pickers/ValueWheelPicker.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/components/pickers/DateTimeWheelPicker.tsx'), 'utf8'),
  ]);
  assert.match(modal, /type ExpandedCustomEditor = 'where' \| 'availability' \| 'budget' \| 'party'/);
  assert.match(modal, /label="Now"[\s\S]*<DateTimeWheelPicker/);
  assert.doesNotMatch(modal, /Choose date\/time/);
  assert.match(modal, /Selected location:[\s\S]*Choose another city/);
  assert.match(dateTimeWheel, /DATE_TIME_WHEEL_VISIBLE_ROWS = 3/);
  assert.doesNotMatch(modal, /customDatePill|Remove custom date/);
  assert.match(modal, /label="Custom"[\s\S]*CustomFilterPill/);
  assert.match(modal, /createDiscoveryFilterDraft\(filters\)/);
  assert.match(modal, /onApply\(commitDiscoveryFilterDraft\(/);
  assert.doesNotMatch(modal, /en-AU|AUD|USD|GBP|EUR|JPY/);
  assert.match(pill, /width: controlHeights\.icon[\s\S]*height: controlHeights\.icon/);
  assert.match(pill, /accessibilityRole="button"/);
  assert.match(pill, /numberOfLines=\{1\}[\s\S]*ellipsizeMode="tail"|ellipsizeMode="tail"[\s\S]*numberOfLines=\{1\}/);
  assert.match(valueWheel, /snapToInterval=\{VALUE_WHEEL_ROW_HEIGHT\}/);
  assert.match(valueWheel, /accessibilityRole="adjustable"/);
  assert.match(valueWheel, /VALUE_WHEEL_ROW_HEIGHT = 44/);
  const budgetGroup = modal.match(/<FilterGroup label="BUDGET">[\s\S]*?<\/FilterGroup>/)?.[0] ?? '';
  assert.match(budgetGroup, /accessibilityLabel="Custom budget amount"/);
  assert.match(budgetGroup, /options=\{CUSTOM_BUDGET_OPTIONS\}/);
  assert.doesNotMatch(budgetGroup, /accent="warm"|relative budget|Low|Moderate|Very high/);
  assert.match(modal, /customMaximumBudgetDollars/);
  const whoPosition = modal.indexOf('<FilterGroup label="WHO">');
  const agePosition = modal.indexOf('<FilterGroup label="AGE">');
  assert.ok(whoPosition >= 0 && agePosition > whoPosition);
  assert.match(modal, /AGE_OPTIONS\.map/);
});
