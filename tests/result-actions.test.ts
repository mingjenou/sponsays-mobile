import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getCandidateMapUrl,
  openCandidateLocationWithGateway,
} from '../src/features/places/candidateLocation';
import { getCandidateReadMoreUrl } from '../src/features/recommendations/candidateDescription';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const place: PlaceCandidate = {
  id: 'place', provider: 'google_places', providerId: 'ChIJGoodMeasure123', source: 'google_places_text_search',
  name: 'Good Measure', address: '193 Lonsdale Street, Melbourne VIC', latitude: -37.8136, longitude: 144.9631,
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

test('Show Location prefers a verified Google Maps URI then a Google Place ID', () => {
  assert.equal(getCandidateMapUrl(place), place.googleMapsUri);
  const placeIdUrl = new URL(getCandidateMapUrl({ ...place, googleMapsUri: undefined })!);
  assert.equal(placeIdUrl.searchParams.get('query_place_id'), place.providerId);
  assert.equal(placeIdUrl.searchParams.get('query'), `${place.name}, ${place.address}`);
  assert.doesNotMatch(placeIdUrl.toString(), /-37\.8136%2C144\.9631/);
});

test('Ticketmaster Show Location searches for venue identity before coordinates', () => {
  const mapUrl = new URL(getCandidateMapUrl({
    ...event,
    venueName: 'Comedy Theatre',
    address: '240 Exhibition Street, Melbourne VIC',
  })!);
  assert.equal(mapUrl.searchParams.get('query'), 'Comedy Theatre, 240 Exhibition Street, Melbourne VIC');
  assert.equal(mapUrl.searchParams.has('query_place_id'), false);
});

test('Show Location uses coordinates only as a last resort and rejects invalid Maps URIs', () => {
  const coordinateOnly = { latitude: -37.8136, longitude: 144.9631 };
  const coordinateUrl = new URL(getCandidateMapUrl(coordinateOnly)!);
  assert.equal(coordinateUrl.searchParams.get('query'), '-37.8136,144.9631');
  assert.equal(getCandidateMapUrl({ latitude: Number.NaN, longitude: 144.9631 }), undefined);
  const invalidProviderUrl = getCandidateMapUrl({ ...place, googleMapsUri: 'https://evil.example/location' });
  assert.doesNotMatch(invalidProviderUrl ?? '', /evil\.example/);
  assert.match(invalidProviderUrl ?? '', /query_place_id=ChIJGoodMeasure123/);
});

test('Show Location opens the identity-preserving HTTPS URL and reports failure', async () => {
  const opened: string[] = [];
  const openedResult = await openCandidateLocationWithGateway(place, {
    openURL: async (url) => { opened.push(url); },
  });
  assert.equal(openedResult, true);
  assert.deepEqual(opened, [place.googleMapsUri]);

  const failed = await openCandidateLocationWithGateway(place, {
    openURL: async () => { throw new Error('unavailable'); },
  });
  assert.equal(failed, false);
});
