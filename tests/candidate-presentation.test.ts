import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { GOOGLE_PLACES_FIELD_MASK, normalizeGoogleTextSearchResponse } from '../src/features/discovery/googlePlaces';
import { GOOGLE_NEARBY_FIELD_MASK, normalizeGoogleNearbyResponse } from '../src/features/discovery/nearbyPlaces';
import { getCandidateMapIcon, getCandidateMapPresentation } from '../src/features/discovery/candidateMapPresentation';
import { isTwentyFourHourPlace } from '../src/features/discovery/placeAvailability';
import { getCandidateAction } from '../src/features/recommendations/candidateAction';
import { getCandidateReadMoreLabel, getCandidateReadMoreUrl } from '../src/features/recommendations/candidateDescription';
import { getCandidateMapUrl } from '../src/features/places/candidateLocation';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));

const place = (primaryType?: string, overrides: Partial<PlaceCandidate> = {}): PlaceCandidate => ({
  id: primaryType ?? 'unknown',
  provider: 'google_places',
  providerId: primaryType ?? 'unknown',
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: 'Verified venue',
  ...(primaryType ? { primaryType, types: [primaryType], category: primaryType.replaceAll('_', ' ') } : {}),
  latitude: -34.92,
  longitude: 138.6,
  tags: [],
  ...overrides,
});

const event: EventCandidate = {
  id: 'event', provider: 'ticketmaster', providerId: 'event', source: 'ticketmaster_discovery',
  kind: 'EVENT', name: 'Verified Concert', category: 'Concert', latitude: -34.92, longitude: 138.6,
  sourceUrl: 'https://events.example/concert', ticketUrl: 'https://tickets.example/concert', tags: ['music', 'concert'],
  startsAt: '2030-08-31T10:00:00Z', opportunityScarcity: 0.8,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
};

test('map icons deterministically represent provider types and retain a safe fallback', () => {
  assert.equal(getCandidateMapIcon(place('restaurant')), 'restaurant');
  assert.equal(getCandidateMapIcon(place('bar')), 'wine');
  assert.equal(getCandidateMapIcon(place('cafe')), 'cafe');
  assert.equal(getCandidateMapIcon(place('bakery')), 'cafe');
  assert.equal(getCandidateMapIcon(place('museum')), 'color-palette');
  assert.equal(getCandidateMapIcon(place('art_gallery')), 'color-palette');
  assert.equal(getCandidateMapIcon(place('park')), 'leaf');
  assert.equal(getCandidateMapIcon(place('hiking_area')), 'leaf');
  assert.equal(getCandidateMapIcon(place('movie_theater')), 'film');
  assert.equal(getCandidateMapIcon(place('live_music_venue')), 'musical-notes');
  assert.equal(getCandidateMapIcon(place('amusement_center')), 'game-controller');
  assert.equal(getCandidateMapIcon(place('shopping_mall')), 'bag-handle');
  assert.equal(getCandidateMapIcon(place('tourist_attraction')), 'camera');
  assert.equal(getCandidateMapIcon(event), 'calendar');
  assert.equal(getCandidateMapIcon(place()), 'location');
  assert.equal(getCandidateMapPresentation(place('vegetarian_restaurant')).family, 'food_drink');
  assert.equal(getCandidateMapIcon(place(undefined, { category: 'Outdoors', tags: ['walking'] })), 'leaf');
});

test('action copy comes from verified type metadata without fabricating cuisine', () => {
  assert.equal(getCandidateAction(place('restaurant')), 'Try a meal here.');
  assert.equal(getCandidateAction(place('vegetarian_restaurant')), 'Try a vegetarian meal here.');
  assert.equal(getCandidateAction(place('bar')), 'Grab a drink here.');
  assert.equal(getCandidateAction(place('cocktail_bar')), 'Grab a cocktail here.');
  assert.equal(getCandidateAction(place('cafe')), 'Stop in for a coffee.');
  assert.equal(getCandidateAction(place('bakery')), 'Stop by this bakery.');
  assert.equal(getCandidateAction(place('bakery', {
    types: ['bakery', 'cafe', 'vegetarian_restaurant'],
    category: 'Bakery',
  })), 'Stop by this bakery.');
  assert.equal(getCandidateAction(place('museum')), 'Explore the museum.');
  assert.equal(getCandidateAction(place('art_gallery')), 'Browse the gallery.');
  assert.equal(getCandidateAction(place('park')), 'Take a walk through the park.');
  assert.equal(getCandidateAction(place('botanical_garden')), 'Explore the gardens.');
  assert.equal(getCandidateAction(place('hiking_area')), 'Head out for a walk or hike.');
  assert.equal(getCandidateAction(place('movie_theater')), 'Catch a movie.');
  assert.equal(getCandidateAction(place('amusement_center')), 'Try an activity at this entertainment venue.');
  assert.equal(getCandidateAction(event), 'See this concert.');
  assert.equal(getCandidateAction(place('restaurant', { name: 'Tokyo Garden' })), 'Try a meal here.');
  assert.doesNotMatch(getCandidateAction(place('restaurant', { name: 'Tokyo Garden' })), /Japanese/);
  assert.equal(getCandidateAction(place('supermarket', { category: 'Food', tags: ['food'] })), 'Explore this place.');
  assert.notEqual(getCandidateAction(place('supermarket', { category: 'Food', tags: ['food'] })), 'Try a meal here.');
  assert.equal(getCandidateAction(place(undefined, { category: 'Food', tags: ['food'] })), 'Explore this place.');
});

test('event actions use verified classification specificity and retain a generic fallback', () => {
  assert.equal(getCandidateAction({ ...event, category: 'Arts & Theatre', tags: [], eventSegment: 'Arts & Theatre', eventGenre: 'Comedy' }), 'Catch this comedy show.');
  assert.equal(getCandidateAction({ ...event, category: 'Music', tags: [], eventSegment: 'Music', eventGenre: undefined }), 'See this live music performance.');
  assert.equal(getCandidateAction({ ...event, category: 'Event', tags: [], eventSegment: undefined, eventGenre: undefined }), 'Catch this event.');
});

test('Google normalization retains exact types, display label, and a validated official website', () => {
  const response = normalizeGoogleTextSearchResponse({ places: [{
    id: 'venue', displayName: { text: 'Green Table' }, formattedAddress: '12 King Street',
    location: { latitude: -34.92, longitude: 138.6 }, primaryType: 'vegetarian_restaurant',
    primaryTypeDisplayName: { text: 'Vegetarian restaurant' }, types: ['vegetarian_restaurant', 'restaurant'],
    regularOpeningHours: { periods: [{ open: { day: 2, hour: 10, minute: 0 }, close: { day: 2, hour: 22, minute: 0 } }] },
    currentOpeningHours: {
      openNow: true,
      specialDays: [{ date: { year: 2030, month: 8, day: 20 } }],
      periods: [{
        open: { day: 2, hour: 11, minute: 0, date: { year: 2030, month: 8, day: 20 } },
        close: { day: 2, hour: 23, minute: 0, date: { year: 2030, month: 8, day: 20 } },
      }],
    },
    websiteUri: 'https://greentable.example/', googleMapsUri: 'https://maps.google.com/?cid=123',
  }] }, { latitude: -34.93, longitude: 138.61 });
  const candidate = response.candidates[0]!;
  assert.equal(candidate.primaryType, 'vegetarian_restaurant');
  assert.equal(candidate.primaryTypeDisplayName, 'Vegetarian restaurant');
  assert.deepEqual(candidate.types, ['vegetarian_restaurant', 'restaurant']);
  assert.equal(candidate.category, 'Vegetarian restaurant');
  assert.equal(candidate.officialWebsiteUrl, 'https://greentable.example/');
  assert.equal(candidate.isOpen, true);
  assert.equal(candidate.regularOpeningPeriods?.[0]?.close?.hour, 22);
  assert.equal(candidate.currentOpeningPeriods?.[0]?.open.date?.day, 20);
  assert.deepEqual(candidate.currentOpeningSpecialDays, [{ year: 2030, month: 8, day: 20 }]);
  assert.equal(getCandidateReadMoreUrl(candidate), 'https://greentable.example/');
  assert.equal(getCandidateReadMoreLabel(candidate), 'Read More');
});

test('Google normalization preserves a 24-hour period with an omitted close point', () => {
  const response = normalizeGoogleTextSearchResponse({ places: [{
    id: 'all-hours-bakery', displayName: { text: 'All-hours fixture' },
    location: { latitude: -34.92, longitude: 138.6 },
    primaryType: 'bakery', types: ['bakery'],
    currentOpeningHours: { openNow: true, periods: [{ open: { day: 0, hour: 0, minute: 0 } }] },
    regularOpeningHours: { periods: [{ open: { day: 0, hour: 0, minute: 0 } }] },
  }] }, { latitude: -34.93, longitude: 138.61 });
  const candidate = response.candidates[0]!;
  assert.equal(candidate.regularOpeningPeriods?.[0]?.close, undefined);
  assert.equal(candidate.isOpen, true);
  assert.equal(isTwentyFourHourPlace(candidate, '2030-08-20T16:30:00.000Z', 'Australia/Adelaide'), true);
});

test('unsafe or absent business websites hide Read More while map and event actions remain separate', () => {
  const googleMapsUri = 'https://maps.google.com/?cid=123';
  for (const websiteUri of ['javascript:alert(1)', 'http://unsafe.example/', undefined]) {
    const response = normalizeGoogleTextSearchResponse({ places: [{
      id: String(websiteUri), displayName: { text: 'Venue' }, location: { latitude: -34.92, longitude: 138.6 },
      primaryType: 'restaurant', websiteUri, googleMapsUri,
    }] }, { latitude: -34.93, longitude: 138.61 });
    assert.equal(response.candidates[0]?.officialWebsiteUrl, undefined);
    assert.equal(getCandidateReadMoreUrl(response.candidates[0]!), undefined);
    assert.equal(getCandidateMapUrl(response.candidates[0]!), googleMapsUri);
    assert.equal(getCandidateReadMoreLabel(response.candidates[0]!), 'Read More');
  }
  assert.equal(getCandidateReadMoreUrl(event), event.ticketUrl);
});

test('shared Google field mask includes the minimum current and future opening-hours fields', () => {
  assert.match(GOOGLE_PLACES_FIELD_MASK, /places\.primaryTypeDisplayName/);
  assert.match(GOOGLE_PLACES_FIELD_MASK, /places\.websiteUri/);
  assert.match(GOOGLE_PLACES_FIELD_MASK, /places\.currentOpeningHours\.openNow/);
  assert.match(GOOGLE_PLACES_FIELD_MASK, /places\.currentOpeningHours\.periods/);
  assert.match(GOOGLE_PLACES_FIELD_MASK, /places\.currentOpeningHours\.specialDays/);
  assert.match(GOOGLE_PLACES_FIELD_MASK, /places\.regularOpeningHours\.periods/);
  assert.doesNotMatch(GOOGLE_PLACES_FIELD_MASK, /editorialSummary|generativeSummary/);
  assert.equal(GOOGLE_NEARBY_FIELD_MASK, GOOGLE_PLACES_FIELD_MASK);
});

test('Nearby Search preserves the same type label and official website as Text Search', () => {
  const response = normalizeGoogleNearbyResponse({ places: [{
    id: 'nearby-venue', displayName: { text: 'Nearby Gallery' },
    location: { latitude: -34.92, longitude: 138.6 }, primaryType: 'art_gallery',
    primaryTypeDisplayName: { text: 'Art gallery' }, types: ['art_gallery'],
    currentOpeningHours: { openNow: true }, websiteUri: 'https://gallery.example/',
    googleMapsUri: 'https://maps.google.com/?cid=456',
  }] }, { latitude: -34.93, longitude: 138.61, requireConfirmedOpenNow: true });
  assert.equal(response.candidates[0]?.primaryTypeDisplayName, 'Art gallery');
  assert.equal(response.candidates[0]?.officialWebsiteUrl, 'https://gallery.example/');
  assert.equal(response.candidates[0]?.source, 'google_places_nearby_search');
});

test('discover-places and discover-nearby are the Edge Functions affected by the shared field mask', async () => {
  const [placesFunction, nearbyFunction] = await Promise.all([
    readFile(resolve(directory, '../supabase/functions/discover-places/index.ts'), 'utf8'),
    readFile(resolve(directory, '../supabase/functions/discover-nearby/index.ts'), 'utf8'),
  ]);
  assert.match(placesFunction, /GOOGLE_PLACES_FIELD_MASK/);
  assert.match(nearbyFunction, /GOOGLE_NEARBY_FIELD_MASK/);
});
