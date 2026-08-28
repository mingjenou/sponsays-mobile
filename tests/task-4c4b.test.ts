import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  getCandidateDescription,
  MAX_CARD_DESCRIPTION_LENGTH,
} from '../src/features/recommendations/candidateDescription';
import type { EventCandidate, PlaceCandidate, PlaceOpeningHoursPeriod } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const requestedDateTime = '2030-08-20T01:30:00.000Z';
const timeZone = 'Australia/Adelaide';
const presentation = { requestedDateTime, timeZone, timeMode: 'NOW' as const };
const alwaysOpen: PlaceOpeningHoursPeriod[] = [{ open: { day: 0, hour: 0, minute: 0 } }];

const place = (extra: Partial<PlaceCandidate> = {}): PlaceCandidate => ({
  id: 'museum',
  providerId: 'museum',
  provider: 'google_places',
  source: 'google_places_text_search',
  kind: 'PLACE',
  name: 'City Museum',
  primaryType: 'museum',
  primaryTypeDisplayName: 'Museum',
  providerTypeLabel: 'Museum',
  types: ['museum'],
  category: 'museum',
  tags: ['museum', 'culture'],
  latitude: -34.9285,
  longitude: 138.6007,
  ...extra,
});

test('Google attribution keeps linked author text and omits author avatar imagery', async () => {
  const hero = await readFile(resolve(directory, '../src/components/cards/CandidateHeroImage.tsx'), 'utf8');
  assert.match(hero, /Google Maps\$\{attributions\.length \? ' · Photo by ' : ''\}/);
  assert.match(hero, /attribution\.displayName/);
  assert.match(hero, /attribution\.uri[\s\S]*accessibilityRole="link"/);
  assert.doesNotMatch(hero, /profile photo|styles\.avatar|attribution\.photoUri\s*\?/);
  assert.match(hero, /attributionLink: \{[^}]*color: colors\.charcoalMuted/);
});

test('Reveal media precedes its action and the action immediately introduces the description', async () => {
  const [summary, reveal] = await Promise.all([
    readFile(resolve(directory, '../src/components/cards/CandidateSourceSummary.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/components/cards/SponsayCard.tsx'), 'utf8'),
  ]);
  const mediaIndex = summary.indexOf('{media}');
  const actionIndex = summary.indexOf('{action ? <Text');
  const descriptionIndex = summary.indexOf('<Text\n        numberOfLines={descriptionNumberOfLines');
  assert.ok(mediaIndex >= 0 && mediaIndex < actionIndex);
  assert.ok(actionIndex < descriptionIndex);
  assert.match(reveal, /compact[\s\S]*descriptionNumberOfLines=\{4\}/);
});

test('metadata-rich museum produces useful multi-sentence card copy within the new maximum', () => {
  const description = getCandidateDescription(place({
    description: 'This museum presents exhibitions covering local social history, design, and material culture.',
    address: 'North Terrace, Adelaide',
    distanceKm: 1.4,
    isOpen: true,
    rating: 4.6,
    userRatingCount: 1842,
  }), presentation);
  assert.equal(MAX_CARD_DESCRIPTION_LENGTH, 320);
  assert.ok(description.length >= 220, `expected a useful card-length blurb, received ${description.length} characters`);
  assert.ok(description.length <= MAX_CARD_DESCRIPTION_LENGTH);
  assert.ok((description.match(/[.!?](?:\s|$)/g) ?? []).length >= 3);
  assert.doesNotMatch(description, /amazing|best|hidden gem|must-see|perfect|popular|iconic/i);
});

test('sparse candidate stays concise instead of inventing filler', () => {
  const description = getCandidateDescription(place({
    primaryType: undefined,
    primaryTypeDisplayName: undefined,
    providerTypeLabel: undefined,
    types: [],
    category: undefined,
    tags: [],
  }));
  assert.equal(description, 'Spend some time at this place near the selected location.');
  assert.ok(description.length < 100);
});

test('event copy uses verified venue and schedule without unsupported promotion', () => {
  const event: EventCandidate = {
    kind: 'EVENT',
    id: 'event',
    providerId: 'event',
    provider: 'ticketmaster',
    source: 'ticketmaster_discovery_api',
    name: 'Jazz Session',
    category: 'Music',
    eventGenre: 'Jazz',
    venueName: 'The Gov',
    startsAt: '2030-08-20T10:00:00.000Z',
    endsAt: '2030-08-20T12:00:00.000Z',
    timeZone,
    latitude: -34.91,
    longitude: 138.59,
    tags: ['music', 'jazz'],
    opportunityScarcity: 0.8,
    verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
  };
  const description = getCandidateDescription(event);
  assert.match(description, /^Jazz music event at The Gov\. It starts Tuesday 20 Aug, 7:30 pm/);
  assert.doesNotMatch(description, /amazing|best|hidden gem|must-see|perfect|popular|iconic/i);
});

test('future descriptions never turn current isOpen state into a future opening claim', () => {
  const description = getCandidateDescription(place({ isOpen: true }), {
    requestedDateTime,
    timeZone,
    timeMode: 'FUTURE',
  });
  assert.doesNotMatch(description, /confirmed open|open for the selected|available for the selected/i);
});

test('24-hour copy requires verified schedule evidence and respects special-day closure', () => {
  const ordinary = place({ primaryType: 'bakery', types: ['bakery'], category: 'bakery', tags: ['bakery'], isOpen: true });
  assert.doesNotMatch(getCandidateDescription(ordinary, presentation), /Open around the clock/);
  assert.match(getCandidateDescription({ ...ordinary, regularOpeningPeriods: alwaysOpen }, presentation), /Open around the clock/);
  assert.doesNotMatch(getCandidateDescription({
    ...ordinary,
    regularOpeningPeriods: alwaysOpen,
    currentOpeningSpecialDays: [{ year: 2030, month: 8, day: 20 }],
    currentOpeningPeriods: [],
  }, presentation), /Open around the clock/);
});
