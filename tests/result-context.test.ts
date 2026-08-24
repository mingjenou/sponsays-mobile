import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createDiscoveryIntent } from '../src/features/discovery/intent';
import { createDefaultDiscoveryFilters } from '../src/features/discovery/options';
import { applyHardFilters } from '../src/features/recommendations/engine/filters';
import type { RecommendationContext } from '../src/features/recommendations/engine';
import type { PlaceCandidate } from '../src/types/place';

const directory = dirname(fileURLToPath(import.meta.url));
const filters = createDefaultDiscoveryFilters(new Date('2030-01-01T00:00:00Z'));
const place = (id: string, priceLevel?: number): PlaceCandidate => ({
  id, provider: 'google_places', providerId: id, source: 'google_places_text_search',
  name: id, latitude: -34.92, longitude: 138.61, distanceKm: 1,
  estimatedDurationMinutes: 60, isOpen: true, tags: [],
  regularOpeningPeriods: [{ open: { day: 0, hour: 0, minute: 0 } }],
  ...(priceLevel === undefined ? {} : { priceLevel }),
});
const context = (maximumPriceLevel?: number): RecommendationContext => ({
  discoveryIntent: createDiscoveryIntent('', filters), interests: [], maximumDistanceKm: 15,
  requestedDateTime: '2030-01-01T00:00:00Z', timeMode: 'FUTURE', partySize: 'two',
  timeZone: 'Australia/Adelaide', rejectedPlaceIds: [],
  ...(maximumPriceLevel === undefined ? {} : { maximumPriceLevel }),
});

test('Flexible allows unknown price while an explicit price band requires known matching metadata', () => {
  const candidates = [place('unknown'), place('free', 0), place('inexpensive', 1), place('moderate', 2), place('expensive', 3)];
  assert.deepEqual(applyHardFilters(candidates, context()).map((candidate) => candidate.id), ['unknown', 'free', 'inexpensive', 'moderate', 'expensive']);
  assert.deepEqual(applyHardFilters(candidates, context(0)).map((candidate) => candidate.id), ['free']);
  assert.deepEqual(applyHardFilters(candidates, context(1)).map((candidate) => candidate.id), ['free', 'inexpensive']);
  assert.deepEqual(applyHardFilters(candidates, context(2)).map((candidate) => candidate.id), ['free', 'inexpensive', 'moderate']);
  assert.deepEqual(applyHardFilters(candidates, context(3)).map((candidate) => candidate.id), ['free', 'inexpensive', 'moderate', 'expensive']);
});

test('result surfaces do not present price while filtering and persistence retain price metadata', async () => {
  const [doScreen, aroundMe, legacyCard, recommendationDetail, plannedList, plannedDetail, eligibilitySource, persistence] = await Promise.all([
    readFile(resolve(directory, '../app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/(tabs)/around-me.tsx'), 'utf8'),
    readFile(resolve(directory, '../src/components/cards/SponsayCard.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/recommendation/[id].tsx'), 'utf8'),
    readFile(resolve(directory, '../app/planned/index.tsx'), 'utf8'),
    readFile(resolve(directory, '../app/planned/[id].tsx'), 'utf8'),
    readFile(resolve(directory, '../src/features/recommendations/eligibility.ts'), 'utf8'),
    readFile(resolve(directory, '../src/features/recommendations/persistenceMapping.ts'), 'utf8'),
  ]);
  assert.doesNotMatch(doScreen, /Price unknown|formatCandidatePrice|wallet-outline/);
  assert.doesNotMatch(legacyCard, /priceLabel|wallet-outline/);
  assert.doesNotMatch(recommendationDetail, /label="Cost"|const price =/);
  assert.doesNotMatch(`${aroundMe}\n${plannedList}\n${plannedDetail}`, /Price unknown|label="Cost"|wallet-outline/);
  assert.match(eligibilitySource, /candidate\.priceLevel === undefined \|\| candidate\.priceLevel > context\.maximumPriceLevel/);
  assert.match(persistence, /price_level: place\.priceLevel/);
});
