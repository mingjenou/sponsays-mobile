import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  EMPTY_SURPRISE_NEARBY_CANDIDATES,
  EVENT_CANDIDATES,
  TYPED_PLACE_CANDIDATES,
} from '../src/features/discovery/candidateLimits';
import type { DiscoveryContext } from '../src/features/discovery/context';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import {
  buildBroadNearbySearches,
  MAX_NEARBY_PROVIDER_CALLS,
  normalizeGoogleNearbyResponses,
} from '../src/features/discovery/nearbyPlaces';
import { DEFAULT_DISCOVERY_FILTERS } from '../src/features/discovery/options';
import { isExplorationSuitable } from '../src/features/discovery/explorationSuitability';
import { getCandidateDescription } from '../src/features/recommendations/candidateDescription';
import {
  evaluateCandidateEligibility,
  isEligibilityEvidenceStale,
} from '../src/features/recommendations/eligibility';
import { makeRecommendation, type RecommendationContext } from '../src/features/recommendations/engine';
import { applyHardFilters } from '../src/features/recommendations/engine/filters';
import { getEmptySurpriseSamplingDistribution } from '../src/features/recommendations/engine/sampling';
import { scoreCandidate } from '../src/features/recommendations/engine/scoring';
import { createRecommendationHistoryEntry } from '../src/features/recommendations/recommendationHistory';
import {
  buildRecentDiversityContextKey,
  clearRecentContextDiversityHistory,
  getRecentContextDiversityHistory,
  RECENT_CONTEXT_DIVERSITY_LIMIT,
  RECENT_CONTEXT_DIVERSITY_TTL_MS,
  rememberRecentContextRecommendation,
} from '../src/features/recommendations/recentContextDiversity';
import type { PlaceCandidate } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const requestedDateTime = '2030-08-20T01:30:00.000Z';
const timeZone = 'Australia/Adelaide';
const alwaysOpen = [{ open: { day: 0, hour: 0, minute: 0 } }];

const place = (id: string, primaryType = 'restaurant', extra: Partial<PlaceCandidate> = {}): PlaceCandidate => ({
  id,
  providerId: id,
  provider: 'google_places',
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: id,
  primaryType,
  types: [primaryType],
  category: primaryType,
  tags: [primaryType],
  latitude: -34.9285,
  longitude: 138.6007,
  distanceKm: 1,
  isOpen: true,
  regularOpeningPeriods: alwaysOpen,
  rating: 4.5,
  userRatingCount: 200,
  ...extra,
});

const filters = { ...DEFAULT_DISCOVERY_FILTERS, requestedDateTime };
const context = (
  query = '',
  activeHistory = [] as ReturnType<typeof createRecommendationHistoryEntry>[],
  recentContextHistory = [] as ReturnType<typeof createRecommendationHistoryEntry>[],
): RecommendationContext => ({
  discoveryIntent: createDiscoveryIntent(query, filters),
  interests: [],
  maximumDistanceKm: 20,
  requestedDateTime,
  timeZone,
  timeMode: 'NOW',
  partySize: 'two',
  rejectedPlaceIds: [],
  recentRecommendations: activeHistory,
  recentContextRecommendations: recentContextHistory,
});

const discoveryContext = (query = '', requested = requestedDateTime): DiscoveryContext => ({
  locationMode: 'CURRENT',
  searchCenter: { latitude: -34.9285, longitude: 138.6007, source: 'device' },
  locationLabel: 'Current location',
  timeZone,
  temporalMode: 'NOW',
  requestedDateTime: requested,
  query,
  searchMode: query ? 'TYPED_INTENT' : 'EMPTY_SURPRISE',
  filters: { ...filters, requestedDateTime: requested },
});

const googlePayload = (candidates: PlaceCandidate[]) => ({
  places: candidates.map((candidate) => ({
    id: candidate.id,
    displayName: { text: candidate.name },
    location: { latitude: candidate.latitude, longitude: candidate.longitude },
    primaryType: candidate.primaryType,
    types: candidate.types,
    currentOpeningHours: { openNow: true, periods: alwaysOpen },
    regularOpeningHours: { periods: alwaysOpen },
  })),
});

test('provider-specific limits remain valid while Empty Surprise delegates to its dedicated acquisition module', async () => {
  assert.equal(EMPTY_SURPRISE_NEARBY_CANDIDATES, 30);
  assert.equal(TYPED_PLACE_CANDIDATES, 20);
  assert.equal(EVENT_CANDIDATES, 20);
  const nearbyCalls = buildBroadNearbySearches({
    latitude: -34.9285,
    longitude: 138.6007,
    maxCandidates: EMPTY_SURPRISE_NEARBY_CANDIDATES,
  });
  assert.equal(nearbyCalls.length, MAX_NEARBY_PROVIDER_CALLS);
  assert.ok(nearbyCalls.every(({ maxResultCount }) => maxResultCount <= 20));

  const doScreen = await readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8');
  assert.match(doScreen, /discoverSurpriseCandidates\(activeDiscoveryContext/);
  assert.match(doScreen, /TYPED_PLACE_CANDIDATES/);
  assert.match(doScreen, /maxCandidates: EVENT_CANDIDATES/);
});

test('a 24-hour bakery deeper than the old 20-result cut reaches the normalized Surprise pool', () => {
  const first = Array.from({ length: 10 }, (_, index) => place(`restaurant-${index}`));
  const second = Array.from({ length: 10 }, (_, index) => place(`cafe-${index}`, 'cafe'));
  const third = [
    place('third-restaurant', 'restaurant'),
    place('third-cafe', 'cafe'),
    place('third-bar', 'bar'),
    place('third-cinema', 'movie_theater'),
    place('third-museum', 'museum'),
    place('third-park', 'park'),
    place('third-attraction', 'tourist_attraction'),
    place('third-other', 'store'),
    place('deep-24-hour-bakery', 'bakery'),
    place('gallery-last', 'art_gallery'),
  ];
  const normalized = normalizeGoogleNearbyResponses(
    [googlePayload(first), googlePayload(second), googlePayload(third)],
    { latitude: -34.9285, longitude: 138.6007, maxCandidates: 30, requireConfirmedOpenNow: true },
  );
  const bakeryIndex = normalized.candidates.findIndex(({ providerId }) => providerId === 'deep-24-hour-bakery');
  assert.ok(bakeryIndex >= 20, `expected bakery after old cut, received index ${bakeryIndex}`);
  const eligible = applyHardFilters(normalized.candidates, context());
  const distribution = getEmptySurpriseSamplingDistribution(
    eligible.map((candidate) => scoreCandidate(candidate, context(), () => 0.5)),
  );
  assert.ok(distribution.some(({ candidate }) => candidate.place.providerId === 'deep-24-hour-bakery'));
  assert.ok(makeRecommendation(normalized.candidates, context(), () => 0.99));
});

test('active history hard-excludes exact venues while recent-context history is only a soft penalty', () => {
  const first = place('first', 'restaurant');
  const alternatives = Array.from({ length: 4 }, (_, index) => place(`alternative-${index}`, 'restaurant'));
  const history = [createRecommendationHistoryEntry(first)];
  assert.equal(makeRecommendation([first], context('', history), () => 0), undefined);

  const scores = [first, ...alternatives].map((candidate) => scoreCandidate(candidate, context(), () => 0.5));
  const distribution = getEmptySurpriseSamplingDistribution(scores, history);
  const firstProbability = distribution.find(({ candidate }) => candidate.place.id === first.id)?.probability ?? 0;
  const alternativeProbability = distribution.find(({ candidate }) => candidate.place.id === alternatives[0]!.id)?.probability ?? 0;
  assert.ok(firstProbability > 0);
  assert.ok(firstProbability < alternativeProbability);
});

test('recent-context memory survives a new NOW session, expires, and changes with meaningful intent', () => {
  clearRecentContextDiversityHistory();
  const firstContext = discoveryContext('', '2030-08-20T01:30:00.000Z');
  const rematerializedNow = discoveryContext('', '2030-08-20T01:31:00.000Z');
  const firstKey = buildRecentDiversityContextKey('user-1', firstContext);
  assert.equal(buildRecentDiversityContextKey('user-1', rematerializedNow), firstKey);
  assert.notEqual(buildRecentDiversityContextKey('user-1', discoveryContext('museum')), firstKey);

  const entry = createRecommendationHistoryEntry(place('remembered'));
  const started = new Date('2030-08-20T01:30:00.000Z');
  for (let index = 0; index < RECENT_CONTEXT_DIVERSITY_LIMIT + 4; index += 1) {
    rememberRecentContextRecommendation(firstKey, { ...entry, providerId: `remembered-${index}` }, started);
  }
  assert.equal(getRecentContextDiversityHistory(firstKey, started).length, RECENT_CONTEXT_DIVERSITY_LIMIT);
  assert.equal(getRecentContextDiversityHistory(
    firstKey,
    new Date(started.getTime() + RECENT_CONTEXT_DIVERSITY_TTL_MS + 1),
  ).length, 0);
});

test('explicit airport and supermarket intent pass suitability while Empty Surprise excludes both', () => {
  const airport = place('airport', 'airport');
  const supermarket = place('supermarket', 'supermarket');
  assert.equal(isExplorationSuitable(airport, ''), false);
  assert.equal(isExplorationSuitable(airport, 'airport'), true);
  assert.equal(isExplorationSuitable(supermarket, ''), false);
  assert.equal(isExplorationSuitable(supermarket, 'supermarket'), true);
  assert.ok(makeRecommendation([airport], context('airport'), () => 0));
  assert.ok(makeRecommendation([supermarket], context('supermarket'), () => 0));
});

test('final-invalid candidates are removed without killing a decision with valid alternatives', () => {
  const invalid = place('invalid', 'restaurant');
  const validB = place('valid-b', 'cafe');
  const validC = place('valid-c', 'museum');
  const selected = makeRecommendation(
    [invalid, validB, validC],
    context(),
    () => 0,
    (candidate, eligibilityContext) => {
      const decision = evaluateCandidateEligibility(candidate, eligibilityContext);
      return candidate.id === invalid.id
        ? { ...decision, eligible: false, reasons: ['PROVIDER_UNVERIFIED'] }
        : decision;
    },
  );
  assert.ok(selected);
  assert.notEqual(selected.place.id, invalid.id);
});

test('stale provider evidence is detected for one bounded Do refetch', async () => {
  const now = new Date('2030-08-20T02:00:00.000Z');
  assert.equal(isEligibilityEvidenceStale('2030-08-20T01:49:59.999Z', now), true);
  assert.equal(isEligibilityEvidenceStale('2030-08-20T01:55:00.000Z', now), false);
  const doScreen = await readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8');
  assert.match(doScreen, /isEligibilityEvidenceStale\(candidatePoolObservedAt\.current, discoveryNow\)[\s\S]*candidatePool\.current = null/);
  assert.doesNotMatch(doScreen, /while\s*\([^)]*isEligibilityEvidenceStale/);
});

test('selected native pin changes only pinColor while key and coordinates remain stable', async () => {
  const screen = await readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8');
  const marker = screen.match(/<Marker[\s\S]*?\/>/)?.[0] ?? '';
  assert.match(marker, /key=\{identity\}/);
  assert.match(marker, /coordinate=\{\{ latitude: candidate\.latitude, longitude: candidate\.longitude \}\}/);
  assert.match(marker, /pinColor=\{mapState\.selectedCandidateId === identity \? colors\.coral : colors\.blue\}/);
  assert.doesNotMatch(marker, /useLegacyPinView/);
  assert.match(marker, /onSelect=\{\(\) => suppressNativeMarkerSelection\(identity\)\}/);
  assert.match(screen, /suppressNativeMarkerSelection\(\);[\s\S]*type: 'select-candidate'/);
  assert.match(screen, /requestAnimationFrame\(hideNativeSelection\)/);
  assert.doesNotMatch(marker, /tracksViewChanges|image=|identifier=|anchor=|zIndex=/);
});

test('off-map Google attribution is exact, provider-specific, and keeps author attribution', async () => {
  const [hero, summary, typeScale] = await Promise.all([
    readFile(resolve(directory, '../src/components/cards/CandidateHeroImage.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/components/cards/CandidateSourceSummary.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/theme/typography.ts'), 'utf8'),
  ]);
  assert.match(hero, /Google Maps\$\{attributions\.length \? ' · Photo by ' : ''\}/);
  assert.match(summary, /candidate\.provider === 'google_places'/);
  assert.match(hero, /authorAttributions/);
  assert.match(hero, /typography\.providerAttribution/);
  assert.match(hero, /attributionLink: \{[^}]*color: colors\.charcoalMuted/);
  assert.match(typeScale, /providerAttribution: \{[^}]*fontSize: 12[^}]*fontWeight: '400'[^}]*fontStyle: 'normal'/);
  assert.doesNotMatch(hero, /candidate\.provider === 'ticketmaster'[\s\S]{0,100}Google Maps/);
});

test('blurbs use requested-time evidence and never turn current isOpen into a future claim', () => {
  const japanese = place('japanese', 'japanese_restaurant', { isOpen: true });
  const futureCopy = getCandidateDescription(japanese, {
    requestedDateTime,
    timeZone,
    timeMode: 'FUTURE',
  });
  assert.doesNotMatch(futureCopy, /confirmed open/i);

  const bakery = place('bakery', 'bakery');
  assert.doesNotMatch(getCandidateDescription(bakery), /Open around the clock/);
  assert.match(getCandidateDescription(bakery, {
    requestedDateTime,
    timeZone,
    timeMode: 'NOW',
  }), /Open around the clock/);
  const specialClosure = {
    ...bakery,
    currentOpeningSpecialDays: [{ year: 2030, month: 8, day: 20 }],
    currentOpeningPeriods: [],
  };
  assert.doesNotMatch(getCandidateDescription(specialClosure, {
    requestedDateTime,
    timeZone,
    timeMode: 'NOW',
  }), /Open around the clock/);
});

test('Google persistence beta gate inventories current tables and prohibits photo persistence', async () => {
  const gate = await readFile(resolve(directory, '../docs/google-places-persistence-release-gate.md'), 'utf8');
  assert.match(gate, /GOOGLE PLACES PERSISTENCE COMPLIANCE REVIEW REQUIRED BEFORE PRIVATE BETA/);
  assert.match(gate, /recommendation_sessions/);
  assert.match(gate, /recommendations/);
  assert.match(gate, /planned_experiences/);
  assert.match(gate, /favourites/);
  assert.match(gate, /Do not durably persist:[\s\S]*Google photo resource names/);
});
