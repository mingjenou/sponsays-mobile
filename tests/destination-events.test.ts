import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildDiscoveryCacheKey } from '../src/features/discovery/cacheKey';
import { resolveDiscoverySearchContext } from '../src/features/discovery/destination';
import { dedupeDiscoveryCandidates } from '../src/features/discovery/deduplication';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import { createDefaultDiscoveryFilters } from '../src/features/discovery/options';
import { getDiscoverySourceStrategy } from '../src/features/discovery/sourceStrategy';
import { eventOverlapsAvailability, normalizeTicketmasterResponse, validateEventProviderRequest } from '../src/features/discovery/ticketmaster';
import { resolveZonedDateTime } from '../src/features/discovery/zonedWhen';
import { getCalendarEventDetails } from '../src/features/calendar/calendarCore';
import { buildPlannedExperience } from '../src/features/planned/plannedLifecycle';
import { applyHardFilters } from '../src/features/recommendations/engine/filters';
import type { RecommendationContext } from '../src/features/recommendations/engine';
import type { EventCandidate, PlaceCandidate } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const request = {
  query: 'Live music', latitude: 51.5074, longitude: -0.1278, radiusMeters: 15_000,
  requestedDateTime: '2030-08-29T18:00:00.000Z', availabilityMinutes: 180,
  destinationTimeZone: 'Europe/London', maxCandidates: 20,
};
const payload = {
  _embedded: { events: [{
    id: 'event-1', name: 'One Night Live', url: 'https://tickets.example/event-1',
    dates: { start: { dateTime: '2030-08-29T18:30:00Z' }, end: { dateTime: '2030-08-29T20:15:00Z' }, status: { code: 'onsale' } },
    classifications: [{ segment: { name: 'Music' }, genre: { name: 'Rock' } }],
    priceRanges: [{ min: 30, max: 55, currency: 'GBP' }],
    images: [{ url: 'https://images.example/small.jpg', width: 200 }, { url: 'https://images.example/large.jpg', width: 1200 }],
    _embedded: { venues: [{ name: 'Roundhouse', timezone: 'Europe/London', location: { latitude: '51.5432', longitude: '-0.1519' }, address: { line1: 'Chalk Farm Road' }, city: { name: 'London' } }] },
  }, {
    id: 'event-2', name: 'Price Unknown', url: 'https://tickets.example/event-2',
    dates: { start: { dateTime: '2030-08-29T19:00:00Z' }, status: { code: 'onsale' } },
    _embedded: { venues: [{ name: 'Venue', timezone: 'Europe/London', location: { latitude: '51.51', longitude: '-0.12' } }] },
  }] },
};

test('current and destination modes choose the correct search center', async () => {
  const current = { latitude: -34.9285, longitude: 138.6007, label: 'Current location', source: 'device' as const };
  const dependencies = {
    getCurrentLocation: async () => current,
    resolveCurrentTimeZone: async () => 'Australia/Adelaide',
  };
  assert.deepEqual(
    await resolveDiscoverySearchContext({ mode: 'current', label: 'Current location', timeZone: 'Australia/Adelaide' }, dependencies),
    { mode: 'current', ...current, timeZone: 'Australia/Adelaide' },
  );
  const london = await resolveDiscoverySearchContext({ mode: 'destination', label: 'London, UK', latitude: 51.5074, longitude: -0.1278, placeId: 'london', timeZone: 'Europe/London' }, dependencies);
  assert.deepEqual([london?.latitude, london?.longitude, london?.source], [51.5074, -0.1278, 'destination']);
});

test('destination local time resolves in its timezone rather than the device timezone', () => {
  assert.equal(resolveZonedDateTime('2026-08-29', '19:00', 'Europe/London'), '2026-08-29T18:00:00.000Z');
  assert.equal(resolveZonedDateTime('2026-08-29', '19:00', 'Australia/Adelaide'), '2026-08-29T09:30:00.000Z');
  assert.throws(() => resolveZonedDateTime('2026-03-29', '01:30', 'Europe/London'), /does not exist/);
});

test('destination and availability changes invalidate candidate-pool cache keys', () => {
  const filters = createDefaultDiscoveryFilters(new Date('2030-08-20T00:00:00Z'));
  const base = { authIdentity: 'user', query: '', filters, radiusKm: 15, location: null };
  const destination = { ...filters, location: { mode: 'destination' as const, label: 'London, UK', latitude: 51.5074, longitude: -0.1278, placeId: 'london', timeZone: 'Europe/London' } };
  assert.notEqual(buildDiscoveryCacheKey(base), buildDiscoveryCacheKey({ ...base, filters: destination }));
  assert.notEqual(buildDiscoveryCacheKey(base), buildDiscoveryCacheKey({ ...base, filters: { ...filters, availability: '180' } }));
});

test('Surprise Me remains empty intent and selects broad provider strategy', () => {
  const filters = createDefaultDiscoveryFilters();
  assert.equal(createDiscoveryIntent('', filters).rawQuery, '');
  assert.equal(getDiscoverySourceStrategy(''), 'events_and_places');
  assert.equal(getDiscoverySourceStrategy('Vegetarian food'), 'places');
  assert.equal(getDiscoverySourceStrategy('Art exhibition'), 'events_and_places');
});

test('Ticketmaster normalization retains verified event semantics and unknowns', () => {
  const candidates = normalizeTicketmasterResponse(payload, request);
  assert.equal(candidates.length, 2);
  const event = candidates[0]!;
  assert.equal(event.kind, 'EVENT'); assert.equal(event.sourceUrl, 'https://tickets.example/event-1');
  assert.equal(event.startsAt, '2030-08-29T18:30:00.000Z'); assert.equal(event.endsAt, '2030-08-29T20:15:00.000Z');
  assert.equal(event.venueName, 'Roundhouse'); assert.equal(event.latitude, 51.5432); assert.equal(event.currency, 'GBP');
  assert.equal(event.eventSegment, 'Music'); assert.equal(event.eventGenre, 'Rock'); assert.equal(event.eventSubGenre, undefined);
  assert.equal(event.category, 'Rock');
  assert.equal(event.opportunityScarcity, 0.9); assert.equal(event.verificationConfidence.scheduledTime, 'high');
  assert.equal(candidates[1]!.priceMin, undefined); assert.equal(candidates[1]!.endsAt, undefined);
});

test('event availability excludes expired, cancelled, and outside-window candidates', () => {
  const event = normalizeTicketmasterResponse(payload, request)[0]!;
  const now = new Date('2030-08-29T12:00:00Z');
  assert.equal(eventOverlapsAvailability(event, request.requestedDateTime, 180, now), true);
  assert.equal(eventOverlapsAvailability(event, '2030-08-30T18:00:00Z', 60, now), false);
  assert.equal(eventOverlapsAvailability({ ...event, eventStatus: 'cancelled' }, request.requestedDateTime, 180, now), false);
  assert.equal(eventOverlapsAvailability(event, request.requestedDateTime, 180, new Date('2030-08-30T00:00:00Z')), false);
});

test('scarcity cannot override a hard event exclusion', () => {
  const event = { ...normalizeTicketmasterResponse(payload, request)[0]!, startsAt: '2020-01-01T00:00:00Z', endsAt: '2020-01-01T02:00:00Z', opportunityScarcity: 1 };
  const filters = createDefaultDiscoveryFilters();
  const context: RecommendationContext = { discoveryIntent: createDiscoveryIntent('concert', filters), interests: [], maximumDistanceKm: 15, availableMinutes: 180, requestedDateTime: '2020-01-01T00:00:00Z', partySize: 'two', rejectedPlaceIds: [] };
  assert.deepEqual(applyHardFilters([event], context), []);
});

test('event planning and calendar preserve verified start and end', () => {
  const event = normalizeTicketmasterResponse(payload, request)[0]!;
  const recommendation = { place: event, score: 1, intentMatchScore: 1, noveltyScore: 1, reason: 'Fits.', confidenceLabel: 'Strong match' as const, recommendationFamily: 'EVENT' as const };
  const plan = buildPlannedExperience(recommendation, '2030-08-29T17:00:00Z');
  assert.equal(plan.plannedFor, event.startsAt); assert.equal(plan.endsAt, event.endsAt); assert.equal(plan.candidateKind, 'EVENT'); assert.equal(plan.timeZone, 'Europe/London');
  const details = getCalendarEventDetails({ ...plan, createdAt: '2030-01-01T00:00:00Z', updatedAt: '2030-01-01T00:00:00Z' });
  assert.equal(details.endDate.toISOString(), event.endsAt);
});

test('provider requests are bounded and secrets stay server-side', async () => {
  assert.equal(validateEventProviderRequest({ ...request, query: 'x'.repeat(121) }).ok, false);
  assert.equal(validateEventProviderRequest({ ...request, radiusMeters: 100_000 }).ok, false);
  const [client, eventEdge, destinationEdge, doScreen] = await Promise.all([
    readFile(resolve(directory, '../src/features/discovery/eventDiscoveryService.ts'), 'utf8'),
    readFile(resolve(directory, '../supabase/functions/discover-events/index.ts'), 'utf8'),
    readFile(resolve(directory, '../supabase/functions/lookup-destination/index.ts'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
  ]);
  assert.doesNotMatch(client, /TICKETMASTER_API_KEY|GOOGLE_PLACES_API_KEY/);
  assert.match(eventEdge, /get\('TICKETMASTER_API_KEY'\)/); assert.match(eventEdge, /authClient\.auth\.getUser/);
  assert.match(destinationEdge, /get\('GOOGLE_PLACES_API_KEY'\)/); assert.match(destinationEdge, /includedPrimaryTypes: \['\(cities\)'\]/);
  assert.doesNotMatch(`${eventEdge}\n${destinationEdge}`, /body\.url|upstreamUrl/);
  assert.match(doScreen, /placeholder="Search an idea\.\.\."/); assert.doesNotMatch(doScreen, /setQuery\(['"]Search an idea/);
});

test('place and event candidates remain distinct even at the same venue', () => {
  const place: PlaceCandidate = { id: 'venue', provider: 'google_places', providerId: 'venue', source: 'google_places_text_search', name: 'Roundhouse', latitude: 51.5432, longitude: -0.1519, tags: ['live music venue'] };
  const event: EventCandidate = normalizeTicketmasterResponse(payload, request)[0]!;
  assert.notEqual(`${place.provider}:${place.providerId}`, `${event.provider}:${event.providerId}`);
  assert.equal(dedupeDiscoveryCandidates([place, event, { ...event }]).length, 2);
});
