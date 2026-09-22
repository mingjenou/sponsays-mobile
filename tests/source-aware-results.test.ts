import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  getCandidateDescription,
  getCandidateReadMoreLabel,
  getCandidateReadMoreSourceType,
  getCandidateReadMoreUrl,
  getCandidateResultCopy,
  getCandidateSourceName,
  isSafeSourceUrl,
  MAX_CARD_DESCRIPTION_LENGTH,
} from '../src/features/recommendations/candidateDescription';
import { getCandidateAction } from '../src/features/recommendations/candidateAction';
import { getCandidateMapUrl } from '../src/features/places/candidateLocation';
import { buildPlannedExperience, getPlannedExperienceAction } from '../src/features/planned/plannedLifecycle';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const place: PlaceCandidate = {
  id: 'google-place', provider: 'google_places', providerId: 'google-place',
  source: 'google_places_text_search', sourceName: 'Google Maps', sourceType: 'place',
  name: 'Green Table', category: 'vegetarian_restaurant', address: '12 King Street, Adelaide',
  primaryType: 'vegetarian_restaurant', types: ['vegetarian_restaurant', 'restaurant'],
  latitude: -34.92, longitude: 138.6, distanceKm: 1.4,
  googleMapsUri: 'https://maps.google.com/?cid=123', tags: ['vegetarian', 'food'],
};
const event: EventCandidate = {
  kind: 'EVENT', id: 'ticketmaster:event', provider: 'ticketmaster', providerId: 'event',
  source: 'ticketmaster_discovery', sourceName: 'Ticketmaster', sourceType: 'ticketing',
  sourceUrl: 'https://tickets.example/events/indie-night', ticketUrl: 'https://tickets.example/events/indie-night',
  name: 'Indie Night', category: 'music', venueName: 'The Gov', startsAt: '2030-08-31T10:00:00Z',
  timeZone: 'Australia/Adelaide', latitude: -34.91, longitude: 138.59, tags: ['music', 'event'],
  opportunityScarcity: 0.9, verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
};

test('Google fallback description uses only verified category, address, and distance', () => {
  assert.equal(
    getCandidateDescription(place),
    'Make this restaurant your next meal stop and check its current menu before you go. It is at 12 King Street, Adelaide, approximately 1.4 km from your search area.',
  );
  assert.doesNotMatch(getCandidateDescription(place), /popular|perfect|best|atmosphere/i);
  assert.equal(getCandidateReadMoreUrl(place), undefined);
  assert.equal(getCandidateMapUrl(place), place.googleMapsUri);
  assert.equal(getCandidateSourceName(place), 'Google Maps');
});

test('merged bakery types cannot turn a verified 24-hour bakery into a vegetarian meal or café', () => {
  const bakery: PlaceCandidate = {
    ...place,
    name: "Bakery on O'Connell",
    primaryType: 'bakery',
    category: 'Bakery',
    types: ['bakery', 'cafe', 'vegetarian_restaurant'],
    regularOpeningPeriods: [{ open: { day: 0, hour: 0, minute: 0 } }],
  };
  const presentation = {
    requestedDateTime: '2030-08-20T08:30:00.000Z',
    timeZone: 'Australia/Adelaide',
    timeMode: 'NOW' as const,
  };
  const copy = getCandidateResultCopy(bakery, presentation);
  assert.equal(copy.subheading, 'Stop by this 24-hour bakery.');
  assert.match(copy.description, /this bakery/);
  assert.match(copy.description, /Open around the clock/);
  assert.doesNotMatch(copy.description, /café|vegetarian meal/);
  const unverified = getCandidateResultCopy({ ...bakery, regularOpeningPeriods: undefined }, presentation);
  assert.equal(unverified.subheading, 'Stop by this bakery.');
  assert.doesNotMatch(unverified.description, /around the clock/);
  const specialClosure = getCandidateResultCopy({
    ...bakery,
    currentOpeningSpecialDays: [{ year: 2030, month: 8, day: 20 }],
    currentOpeningPeriods: [{
      open: { day: 2, hour: 9, minute: 0, date: { year: 2030, month: 8, day: 20 } },
      close: { day: 2, hour: 17, minute: 0, date: { year: 2030, month: 8, day: 20 } },
    }],
  }, presentation);
  assert.equal(specialClosure.subheading, 'Stop by this bakery.');
  assert.doesNotMatch(specialClosure.description, /around the clock/);
});

test('trusted provider prose is sanitized and safely truncated for cards', () => {
  const long = `<p>${'Verified provider detail '.repeat(20)}</p>`;
  const description = getCandidateDescription({ ...place, description: long });
  assert.ok(description.length <= MAX_CARD_DESCRIPTION_LENGTH);
  assert.ok(description.endsWith('…'));
  assert.doesNotMatch(description, /<p>/);
});

test('approved official website event copy personalizes subheading without duplicating its lead sentence', () => {
  const approvedEvent: EventCandidate = {
    ...event,
    provider: 'official_web',
    sourceType: 'official_site',
    sourceUrl: 'https://official.example/event',
    description: 'Local artists turn the hall into a gallery. Explore their new installations and meet the makers.',
  };
  const copy = getCandidateResultCopy(approvedEvent);
  assert.equal(copy.subheading, 'Local artists turn the hall into a gallery.');
  assert.match(copy.description, /Explore their new installations and meet the makers/);
  assert.doesNotMatch(copy.description, /Local artists turn the hall into a gallery/);
  assert.equal(getCandidateResultCopy({ ...approvedEvent, provider: 'ticketmaster' }).subheading, 'See this live music performance.');
  assert.equal(getCandidateResultCopy(place).subheading, 'Try a vegetarian meal here.');
});

test('Ticketmaster fallback uses verified event time and venue and retains its event URL', () => {
  const description = getCandidateDescription(event);
  assert.match(description, /^Live music event at The Gov\. It starts /);
  assert.match(description, /Saturday/);
  assert.equal(getCandidateReadMoreUrl(event), event.ticketUrl);
  assert.equal(getCandidateSourceName(event), 'Ticketmaster');
});

test('a Google venue is not described as a scheduled event', () => {
  const venue: PlaceCandidate = { ...place, name: 'Live Room', category: 'live_music_venue', liveMusic: true, address: undefined, distanceKm: undefined };
  const description = getCandidateDescription(venue);
  assert.equal(description, 'Visit this live music venue and check its current programme before you go.');
  assert.doesNotMatch(description, /scheduled|tonight|performing|concert at/i);
});

test('an event without a trusted timezone does not invent a local event time', () => {
  const description = getCandidateDescription({ ...event, timeZone: undefined });
  assert.equal(description, 'Live music event at The Gov.');
  assert.doesNotMatch(description, /Saturday|evening|tonight/);
});

test('event description leads with verified classification before provider logistics', () => {
  const description = getCandidateDescription({
    ...event,
    category: 'Comedy',
    eventSegment: 'Arts & Theatre',
    eventGenre: 'Comedy',
    description: '<p>Approximate running time: 90 minutes.</p>',
  });
  assert.match(description, /^Comedy show at The Gov/);
  assert.match(description, /Approximate running time: 90 minutes\./);
  assert.ok(description.length <= MAX_CARD_DESCRIPTION_LENGTH);
  assert.doesNotMatch(description, /<p>/);
});

test('source priority uses official website then provider fallback and rejects unsafe URLs', () => {
  const official = 'https://greentable.example/about';
  assert.equal(getCandidateReadMoreUrl({ ...place, officialWebsiteUrl: official }), official);
  assert.equal(getCandidateReadMoreLabel({ ...place, officialWebsiteUrl: official }), 'Read More');
  assert.equal(getCandidateReadMoreSourceType({ ...place, officialWebsiteUrl: official }), 'official_site');
  assert.equal(getCandidateReadMoreUrl({ ...place, sourceUrl: 'https://trusted.example/venue' }), 'https://trusted.example/venue');
  assert.equal(getCandidateReadMoreUrl({ ...place, officialWebsiteUrl: 'javascript:alert(1)', sourceUrl: 'javascript:alert(1)' }), undefined);
  assert.equal(getCandidateReadMoreUrl({ ...event, sourceUrl: 'https://events.example/listing', ticketUrl: 'https://tickets.example/safe' }), 'https://tickets.example/safe');
  assert.equal(getCandidateReadMoreUrl({ ...event, sourceUrl: 'http://tickets.example/insecure', ticketUrl: undefined }), undefined);
  assert.equal(isSafeSourceUrl('https://example.com/path'), true);
  assert.equal(isSafeSourceUrl('javascript:alert(1)'), false);
  assert.equal(isSafeSourceUrl('data:text/plain,bad'), false);
  assert.equal(isSafeSourceUrl('custom://unsafe'), false);
});

test('future approved website events retain their original HTTPS listing', () => {
  const councilEvent: EventCandidate = {
    ...event,
    provider: 'city_of_adelaide',
    source: 'city_event_feed',
    sourceName: 'City of Adelaide',
    sourceType: 'event_feed',
    sourceUrl: 'https://www.cityofadelaide.com.au/events/example',
    ticketUrl: undefined,
  };
  assert.equal(getCandidateReadMoreUrl(councilEvent), councilEvent.sourceUrl);
  assert.equal(getCandidateSourceName(councilEvent), 'City of Adelaide');
});

test('missing information source hides Read More through the shared safe-source contract', async () => {
  assert.equal(getCandidateReadMoreUrl({ ...place, sourceUrl: undefined, googleMapsUri: undefined }), undefined);
  const component = await readFile(resolve(directory, '../src/components/cards/CandidateSourceSummary.tsx'), 'utf8');
  assert.match(component, /safeSourceUrl \? \(/);
  assert.match(component, /readMoreLabel = 'Read More'/);
  assert.match(component, /descriptionNumberOfLines \?\? \(compact \? 3 : undefined\)/);
  assert.match(component, /\{readMoreLabel\}<\/Text>/);
  assert.match(component, />Show Location<\/Text>/);
  assert.doesNotMatch(component, />Website<\/Text>|Source: \{sourceName\}/);
});

test('description and source metadata persist into Planned', () => {
  const recommendation = { place: event, score: 1, intentMatchScore: 1, noveltyScore: 1, reason: 'Internal only.', confidenceLabel: 'Strong match' as const, recommendationFamily: 'EVENT' as const };
  const plan = buildPlannedExperience(recommendation, event.startsAt);
  assert.equal(plan.description, getCandidateDescription(event));
  assert.equal(plan.sourceUrl, event.sourceUrl);
  assert.equal(plan.sourceName, 'Ticketmaster');
  assert.equal(plan.sourceType, 'ticketing');
  assert.equal(getPlannedExperienceAction(plan), getCandidateAction(event));
});

test('official website destination persists through existing Planned source fields', () => {
  const officialWebsiteUrl = 'https://greentable.example/';
  const recommendation = { place: { ...place, officialWebsiteUrl }, score: 1, intentMatchScore: 1, noveltyScore: 1, reason: 'Internal only.', confidenceLabel: 'Strong match' as const, recommendationFamily: 'CULTURE' as const };
  const plan = buildPlannedExperience(recommendation, '2030-08-31T10:00:00Z');
  assert.equal(plan.sourceUrl, officialWebsiteUrl);
  assert.equal(plan.sourceName, 'Google Maps');
  assert.equal(plan.sourceType, 'official_site');
  assert.equal(getPlannedExperienceAction(plan), 'Explore this place.');
});

test('database mapping keeps source name and type fields ready for authenticated plans', async () => {
  const [core, migration] = await Promise.all([
    readFile(resolve(directory, '../src/features/planned/plannedPersistenceCore.ts'), 'utf8'),
    readFile(resolve(directory, '../supabase/migrations/20260823_source_aware_results.sql'), 'utf8'),
  ]);
  assert.match(core, /source_name: input\.sourceName/);
  assert.match(core, /source_type: input\.sourceType/);
  assert.match(migration, /planned_experiences[\s\S]*source_name[\s\S]*source_type/);
});

test('primary result omits Why we picked this and all result surfaces share source summary', async () => {
  const [doScreen, aroundMe, recommendationDetail, planned] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/recommendation/[id].tsx'), 'utf8'),
    readFile(resolve(directory, '../app/planned/[id].tsx'), 'utf8'),
  ]);
  assert.doesNotMatch(doScreen, /Why we picked this|recommendation\.reason/);
  assert.doesNotMatch(recommendationDetail, /Why we picked this/);
  assert.match(doScreen, /CandidateSourceSummary/);
  assert.match(aroundMe, /CandidateSourceSummary/);
  assert.match(recommendationDetail, /CandidateSourceSummary/);
  assert.match(planned, /ResultSourceSummary/);
  assert.match(planned, /getPlannedExperienceAction/);
  assert.match(doScreen, /CandidateSourceSummary[\s\S]*candidate=\{place\}[\s\S]*showLocation/);
  assert.doesNotMatch(aroundMe, /CandidateSourceSummary candidate=\{selected\} compact showLocation/);
});
