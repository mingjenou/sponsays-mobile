import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getCandidateMapUrl,
  getGoogleMapsAppUrl,
  openCandidateLocationWithGateway,
} from '../src/features/places/candidateLocation';
import { getCandidateReadMoreUrl } from '../src/features/recommendations/candidateDescription';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const place: PlaceCandidate = {
  id: 'place', provider: 'google_places', providerId: 'place', source: 'google_places_text_search',
  name: 'Good Measure', latitude: -37.8136, longitude: 144.9631,
  googleMapsUri: 'https://maps.google.com/?cid=123', sourceUrl: 'https://maps.google.com/?cid=123', tags: [],
};

const event: EventCandidate = {
  id: 'event', provider: 'ticketmaster', providerId: 'event', source: 'ticketmaster_discovery',
  kind: 'EVENT', name: 'Live Event', latitude: -37.81, longitude: 144.96, tags: [],
  ticketUrl: 'https://tickets.example/event', sourceUrl: 'https://events.example/event',
  startsAt: '2030-08-31T10:00:00Z', opportunityScarcity: 0.8,
  verificationConfidence: { placeExistence: 'high', scheduledTime: 'high' },
};

test('Read More prefers official information and never falls back to Google Maps', () => {
  assert.equal(getCandidateReadMoreUrl({ ...place, officialWebsiteUrl: 'https://goodmeasure.example/' }), 'https://goodmeasure.example/');
  assert.equal(getCandidateReadMoreUrl(place), undefined);
  assert.equal(getCandidateReadMoreUrl({ ...place, officialWebsiteUrl: 'javascript:alert(1)' }), undefined);
});

test('event Read More prioritizes the ticket page over its event source', () => {
  assert.equal(getCandidateReadMoreUrl(event), event.ticketUrl);
  assert.equal(getCandidateReadMoreUrl({ ...event, ticketUrl: undefined }), event.sourceUrl);
});

test('Show Location prefers a verified Google Maps URI and builds a coordinate fallback', () => {
  assert.equal(getCandidateMapUrl(place), place.googleMapsUri);
  assert.equal(
    getCandidateMapUrl({ ...place, googleMapsUri: undefined }),
    'https://www.google.com/maps/search/?api=1&query=-37.8136%2C144.9631',
  );
  assert.equal(getCandidateMapUrl({ ...place, googleMapsUri: undefined, latitude: Number.NaN }), undefined);
  assert.equal(getCandidateMapUrl({ ...place, googleMapsUri: 'https://evil.example/location' }), 'https://www.google.com/maps/search/?api=1&query=-37.8136%2C144.9631');
});

test('iOS Show Location prefers the Google Maps app and does not open web when handoff succeeds', async () => {
  const opened: string[] = [];
  const result = await openCandidateLocationWithGateway(place, 'ios', {
    canOpenURL: async (url) => url.startsWith('comgooglemaps://'),
    openURL: async (url) => { opened.push(url); },
  });
  assert.equal(result, true);
  assert.deepEqual(opened, [getGoogleMapsAppUrl(place)]);
});

test('Show Location falls back to Google Maps web and reports complete failure', async () => {
  const opened: string[] = [];
  const fallback = await openCandidateLocationWithGateway(place, 'ios', {
    canOpenURL: async () => false,
    openURL: async (url) => { opened.push(url); },
  });
  assert.equal(fallback, true);
  assert.deepEqual(opened, [place.googleMapsUri]);

  const failed = await openCandidateLocationWithGateway(place, 'android', {
    canOpenURL: async () => false,
    openURL: async () => { throw new Error('unavailable'); },
  });
  assert.equal(failed, false);
});
