import assert from 'node:assert/strict';
import test from 'node:test';

import { normalizeDiscoveryCandidate } from '../src/features/discovery/activityCandidate';
import { classifyDaylightSuitability } from '../src/features/discovery/daylightSuitability';
import type { EnvironmentalContext } from '../src/features/discovery/environmentalContext';
import { createEnvironmentalFinalRecommendationValidator } from '../src/features/discovery/finalValidation';
import {
  SupabaseEnvironmentalContextProvider,
} from '../src/features/discovery/supabaseEnvironmentalContextProvider';
import { buildResultControlledPool } from '../src/features/recommendations/resultControls';
import type { EligibilityContext } from '../src/features/recommendations/eligibility';
import type { PlaceCandidate } from '../src/types/place';
import {
  createOpenMeteoUrl,
  parseOpenMeteoWeather,
  validateWeatherRequest,
} from '../supabase/functions/_shared/openMeteoWeather';

const CENTER = { latitude: -34.9285, longitude: 138.6007 };
const DAY = '2030-01-15T02:00:00.000Z';
const NIGHT = '2030-01-15T12:30:00.000Z';

const place = (primaryType = 'hiking_trail'): PlaceCandidate => ({
  id: `google_places:${primaryType}`,
  providerId: primaryType,
  provider: 'google_places',
  source: 'google_places_nearby_search',
  kind: 'PLACE',
  name: primaryType,
  primaryType,
  types: [primaryType],
  latitude: CENTER.latitude,
  longitude: CENTER.longitude,
  isOpen: true,
  regularOpeningPeriods: [{ open: { day: 0, hour: 0, minute: 0 } }],
  tags: [primaryType],
});

const eligibility = (requestedDateTime: string): EligibilityContext => ({
  locationMode: 'CURRENT',
  searchCenter: CENTER,
  timeZone: 'Australia/Adelaide',
  requestedDateTime,
  timeMode: 'NOW',
  availabilityMinutes: 120,
  maximumDistanceKm: 20,
  query: 'something outdoors',
  rejectedPlaceIds: [],
  recentRecommendations: [],
  evidenceObservedAt: requestedDateTime,
  now: new Date(requestedDateTime),
});

const weather = (
  at: string,
  precipitation: EnvironmentalContext['precipitation'] = 'none',
): EnvironmentalContext => ({
  observedAt: at,
  retrievedAt: at,
  precipitation,
  precipitationMillimetres: precipitation === 'none' ? 0 : 1.2,
  severeWeather: false,
  provider: 'open-meteo-customer',
  sourceUrl: 'https://open-meteo.com/',
  legalUsageStatus: 'APPROVED',
  attribution: 'Weather data by Open-Meteo.com',
});

const officialFacilityEvidence = (
  candidate: PlaceCandidate,
  facility: 'lighting' | 'shelter',
) => {
  const normalized = normalizeDiscoveryCandidate(candidate, NIGHT);
  return {
    ...normalized,
    attributes: {
      environmentalFacilities: {
        [facility]: { status: 'CONFIRMED', sourceIds: ['official-venue'] },
      },
    },
    provenance: [{
      ...normalized.provenance[0]!,
      sourceId: 'official-venue',
      authority: 'OFFICIAL_VENUE' as const,
    }],
  };
};

test('solar suitability is deterministic for Adelaide daylight and darkness', () => {
  assert.equal(classifyDaylightSuitability(CENTER.latitude, CENTER.longitude, new Date(DAY)), 'DAYLIGHT');
  assert.equal(classifyDaylightSuitability(CENTER.latitude, CENTER.longitude, new Date(NIGHT)), 'DARK');
  assert.equal(classifyDaylightSuitability(999, CENTER.longitude, new Date(DAY)), 'UNKNOWN');
});

test('rain and darkness hard-exclude exposed outdoor candidates', () => {
  const candidate = place('hiking_trail');
  const rain = buildResultControlledPool([candidate], eligibility(DAY), {
    evidenceFor: () => ({
      activityCandidate: normalizeDiscoveryCandidate(candidate, DAY),
      environmentalContext: weather(DAY, 'rain'),
      environmentalAssessmentRequired: true,
    }),
  });
  assert.equal(rain.eligibleCandidates.length, 0);
  assert.equal(rain.rejectedCandidates[0]?.decision.disposition, 'HARD_EXCLUDE');
  assert.ok(rain.rejectedCandidates[0]?.decision.reasons.includes('RAIN_EXPOSED_OUTDOOR'));

  const dark = buildResultControlledPool([candidate], eligibility(NIGHT), {
    evidenceFor: () => ({
      activityCandidate: normalizeDiscoveryCandidate(candidate, NIGHT),
      environmentalContext: weather(NIGHT),
      environmentalAssessmentRequired: true,
    }),
  });
  assert.equal(dark.eligibleCandidates.length, 0);
  assert.ok(dark.rejectedCandidates[0]?.decision.reasons.includes('UNSAFE_DARKNESS'));
});

test('only provenance-backed shelter or lighting can override its matching exclusion', () => {
  const candidate = place('beach');
  const lit = buildResultControlledPool([candidate], eligibility(NIGHT), {
    evidenceFor: () => ({
      activityCandidate: officialFacilityEvidence(candidate, 'lighting'),
      environmentalContext: weather(NIGHT),
      environmentalAssessmentRequired: true,
    }),
  });
  assert.deepEqual(lit.eligibleCandidates, [candidate]);

  const sheltered = buildResultControlledPool([candidate], eligibility(DAY), {
    evidenceFor: () => ({
      activityCandidate: officialFacilityEvidence(candidate, 'shelter'),
      environmentalContext: weather(DAY, 'rain'),
      environmentalAssessmentRequired: true,
    }),
  });
  assert.deepEqual(sheltered.eligibleCandidates, [candidate]);

  const unproven = normalizeDiscoveryCandidate(candidate, NIGHT);
  const rejected = buildResultControlledPool([candidate], eligibility(NIGHT), {
    evidenceFor: () => ({
      activityCandidate: {
        ...unproven,
        attributes: { environmentalFacilities: { lighting: { status: 'CONFIRMED', sourceIds: ['missing'] } } },
      },
      environmentalContext: weather(NIGHT),
      environmentalAssessmentRequired: true,
    }),
  });
  assert.equal(rejected.eligibleCandidates.length, 0);
});

test('missing weather excludes only exposed outdoor candidates from live controlled paths', () => {
  const hike = place('hiking_trail');
  const cafe = place('cafe');
  const pool = buildResultControlledPool([hike, cafe], eligibility(DAY), {
    evidenceFor: (candidate) => ({
      activityCandidate: normalizeDiscoveryCandidate(candidate, DAY),
      environmentalAssessmentRequired: true,
    }),
  });
  assert.deepEqual(pool.eligibleCandidates.map(({ providerId }) => providerId), ['cafe']);
  assert.equal(pool.rejectedCandidates[0]?.decision.disposition, 'REQUIRE_VERIFICATION');
  assert.ok(pool.rejectedCandidates[0]?.decision.reasons.includes('WEATHER_EVIDENCE_UNKNOWN'));
});

test('selected-finalist validation re-applies environmental safety', async () => {
  const candidate = place('hiking_trail');
  const activity = normalizeDiscoveryCandidate(candidate, NIGHT);
  const context = {
    locationMode: 'CURRENT' as const,
    searchCenter: { ...CENTER, source: 'device' as const },
    locationLabel: 'Current location',
    timeZone: 'Australia/Adelaide',
    temporalMode: 'NOW' as const,
    requestedDateTime: NIGHT,
    query: 'hike',
    searchMode: 'TYPED_INTENT' as const,
    filters: null,
  };
  const validator = createEnvironmentalFinalRecommendationValidator(weather(NIGHT));
  assert.deepEqual(await validator.validate(activity, context, new Date(NIGHT)), {
    valid: false,
    reason: 'UNSAFE',
  });
});

test('commercial Open-Meteo contract is server-only, bounded and parsed fail-closed', async () => {
  const request = { ...CENTER, at: DAY };
  assert.equal(validateWeatherRequest(request, new Date('2030-01-14T12:00:00.000Z')).ok, true);
  assert.equal(validateWeatherRequest({ ...request, latitude: 999 }, new Date(DAY)).ok, false);
  const url = createOpenMeteoUrl(request, 'server-secret');
  assert.equal(url.hostname, 'customer-api.open-meteo.com');
  assert.equal(url.searchParams.get('apikey'), 'server-secret');
  const parsed = parseOpenMeteoWeather({
    hourly: {
      time: ['2030-01-15T02:00'],
      temperature_2m: [24],
      precipitation: [1.2],
      rain: [1],
      showers: [0.2],
      snowfall: [0],
      weather_code: [61],
    },
  }, request, DAY);
  assert.equal(parsed?.precipitation, 'rain');
  assert.equal(parsed?.legalUsageStatus, 'APPROVED');
  assert.equal(parseOpenMeteoWeather({ hourly: {} }, request, DAY), undefined);

  let invoked = '';
  const provider = new SupabaseEnvironmentalContextProvider({
    invoke: async (name) => {
      invoked = name;
      return { data: { context: parsed }, error: null };
    },
  });
  assert.equal((await provider.getContext(CENTER, DAY))?.precipitation, 'rain');
  assert.equal(invoked, 'discover-weather');
});
