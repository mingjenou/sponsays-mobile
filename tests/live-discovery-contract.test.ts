import assert from 'node:assert/strict';
import test from 'node:test';
import { projectVerifiedCandidate } from '@/src/features/discovery/live/projectVerifiedCandidate';
import type {
  EvidenceClaim,
  EventOccurrenceEvidenceCandidate,
  EventTiming,
  PlaceEvidenceCandidate,
} from '@/src/features/discovery/live/types';

const NOW = '2026-09-10T02:00:00.000Z';

const liveClaim = <T>(
  value: T,
  overrides: Partial<EvidenceClaim<T>> = {},
): EvidenceClaim<T> => ({
  value,
  source: { kind: 'live', sourceId: 'official-directory', authority: 'official' },
  retrievedAtIso: '2026-09-10T01:00:00.000Z',
  verifiedAtIso: '2026-09-10T01:05:00.000Z',
  expiresAtIso: '2026-09-10T03:00:00.000Z',
  confidence: 'high',
  ...overrides,
});

const placeRecord = (): PlaceEvidenceCandidate => ({
  kind: 'place',
  recordId: 'record-place-1',
  placeIdentity: [liveClaim('place-1')],
  name: [liveClaim('Adelaide Test Garden')],
  category: [liveClaim('Outdoors')],
  location: [liveClaim({ latitude: -34.9285, longitude: 138.6007 })],
  address: [liveClaim('1 Test Street, Adelaide SA 5000')],
  tags: [liveClaim(['outdoors', 'walking'])],
  availability: [liveClaim(true)],
  rating: [liveClaim(4.7)],
  reviewCount: [liveClaim(250)],
  priceLevel: [liveClaim(0)],
  distanceKm: [liveClaim(1.2)],
  estimatedDurationMinutes: [liveClaim(60)],
});

const eventRecord = (): EventOccurrenceEvidenceCandidate => ({
  kind: 'event_occurrence',
  recordId: 'record-occurrence-1',
  eventIdentity: [liveClaim('event-series-1')],
  occurrenceIdentity: [liveClaim('event-series-1:2026-09-10T02:30:00.000Z')],
  venueIdentity: [liveClaim('venue-1')],
  name: [liveClaim('Verified Live Music')],
  category: [liveClaim('Live music')],
  location: [liveClaim({ latitude: -34.922, longitude: 138.596 })],
  address: [liveClaim('2 Test Lane, Adelaide SA 5000')],
  tags: [liveClaim(['live music', 'nightlife'])],
  timing: [
    liveClaim({
      startsAtIso: '2026-09-10T02:30:00.000Z',
      endsAtIso: '2026-09-10T04:00:00.000Z',
      timeZone: 'Australia/Adelaide',
    }),
  ],
  availability: [liveClaim('available')],
  status: [liveClaim('scheduled')],
  priceLevel: [liveClaim(2)],
  distanceKm: [liveClaim(2.4)],
});

test('valid place evidence projects into the existing PlaceCandidate boundary', () => {
  const result = projectVerifiedCandidate(placeRecord(), { nowIso: NOW });
  assert.equal(result.kind, 'accepted');
  if (result.kind !== 'accepted') return;
  assert.deepEqual(result.candidate, {
    id: 'place-1',
    name: 'Adelaide Test Garden',
    category: 'Outdoors',
    latitude: -34.9285,
    longitude: 138.6007,
    address: '1 Test Street, Adelaide SA 5000',
    tags: ['outdoors', 'walking'],
    isOpen: true,
    rating: 4.7,
    reviewCount: 250,
    priceLevel: 0,
    distanceKm: 1.2,
    estimatedDurationMinutes: 60,
  });
  assert.equal(result.evidenceLabel, 'live');
  assert.deepEqual(result.sourceAuthorities, ['official']);
});

test('valid event evidence keeps the occurrence separate and derives its duration', () => {
  const result = projectVerifiedCandidate(eventRecord(), { nowIso: NOW });
  assert.equal(result.kind, 'accepted');
  if (result.kind !== 'accepted') return;
  assert.equal(result.candidate.id, 'event-series-1:2026-09-10T02:30:00.000Z');
  assert.equal(result.candidate.estimatedDurationMinutes, 90);
  assert.equal(result.recordKind, 'event_occurrence');
  assert.equal('isOpen' in result.candidate, false);
});

test('event start and end require canonical UTC timestamps', () => {
  for (const startsAtIso of [
    '2026-09-10 02:30:00',
    '2026-09-10T12:00:00+09:30',
    '2026-02-31T02:30:00.000Z',
  ]) {
    const record = eventRecord();
    record.timing = [liveClaim({ ...record.timing[0]!.value, startsAtIso })];
    assert.deepEqual(projectVerifiedCandidate(record, { nowIso: NOW }), {
      kind: 'rejected',
      reason: 'invalid_evidence',
      field: 'timing',
    });
  }
});

test('event timing rejects missing and invalid IANA timezones', () => {
  const missing = eventRecord();
  delete (missing.timing[0]!.value as Partial<EventTiming>).timeZone;
  const invalid = eventRecord();
  invalid.timing = [liveClaim({ ...invalid.timing[0]!.value, timeZone: 'Mars/Olympus' })];

  for (const record of [missing, invalid]) {
    assert.deepEqual(projectVerifiedCandidate(record, { nowIso: NOW }), {
      kind: 'rejected',
      reason: 'invalid_evidence',
      field: 'timing',
    });
  }
});

test('missing availability is rejected', () => {
  const record = placeRecord();
  delete (record as Partial<PlaceEvidenceCandidate>).availability;
  assert.deepEqual(projectVerifiedCandidate(record, { nowIso: NOW }), {
    kind: 'rejected',
    reason: 'missing_evidence',
    field: 'availability',
  });
});

test('stale critical evidence is rejected at the deterministic decision time', () => {
  const record = placeRecord();
  record.name = [liveClaim('Adelaide Test Garden', { expiresAtIso: NOW })];
  assert.deepEqual(projectVerifiedCandidate(record, { nowIso: NOW }), {
    kind: 'rejected',
    reason: 'stale_evidence',
    field: 'name',
  });
});

test('conflicting critical values are rejected instead of using source precedence', () => {
  const record = placeRecord();
  record.address = [
    liveClaim('1 Test Street, Adelaide SA 5000'),
    liveClaim('99 Conflicting Road, Adelaide SA 5000', {
      source: { kind: 'live', sourceId: 'licensed-feed', authority: 'licensed' },
    }),
  ];
  assert.deepEqual(projectVerifiedCandidate(record, { nowIso: NOW }), {
    kind: 'rejected',
    reason: 'conflicting_evidence',
    field: 'address',
  });
});

test('a changed occurrence identity cannot replace the selected occurrence', () => {
  const result = projectVerifiedCandidate(eventRecord(), {
    nowIso: NOW,
    expectedIdentity: 'event-series-1:2026-09-11T02:30:00.000Z',
  });
  assert.deepEqual(result, {
    kind: 'rejected',
    reason: 'identity_changed',
    field: 'occurrenceIdentity',
  });
});

test('fixture evidence is labelled mock and never live', () => {
  const record = placeRecord();
  for (const claims of Object.values(record)) {
    if (!Array.isArray(claims)) continue;
    for (const claim of claims as EvidenceClaim<unknown>[]) {
      claim.source = { kind: 'mock', sourceId: 'adelaide-fixture', authority: 'fixture' };
    }
  }
  const result = projectVerifiedCandidate(record, { nowIso: NOW });
  assert.equal(result.kind, 'accepted');
  if (result.kind !== 'accepted') return;
  assert.equal(result.evidenceLabel, 'mock');
  assert.deepEqual(result.sourceAuthorities, ['fixture']);
});

test('accepted projections retain frozen field source and freshness evidence', () => {
  const result = projectVerifiedCandidate(placeRecord(), { nowIso: NOW });
  assert.equal(result.kind, 'accepted');
  if (result.kind !== 'accepted') return;
  assert.equal(result.recordKind, 'place');
  assert.equal(result.sourceRecordId, 'record-place-1');
  const nameEvidence = result.evidence.find((entry) => entry.field === 'name');
  assert.ok(nameEvidence);
  assert.equal(nameEvidence.sourceId, 'official-directory');
  assert.equal(nameEvidence.verifiedAtIso, '2026-09-10T01:05:00.000Z');
  assert.equal(nameEvidence.expiresAtIso, '2026-09-10T03:00:00.000Z');
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.evidence), true);
  assert.equal(Object.isFrozen(nameEvidence), true);
});

test('invalid optional numeric ranges are rejected by field', () => {
  for (const [field, value] of [
    ['rating', 5.1],
    ['rating', -0.1],
    ['reviewCount', 1.5],
    ['reviewCount', -1],
    ['priceLevel', 2.5],
    ['priceLevel', 5],
    ['distanceKm', -0.1],
    ['estimatedDurationMinutes', 0],
  ] as const) {
    const record = placeRecord();
    (record as unknown as Record<string, unknown>)[field] = [liveClaim(value)];
    assert.deepEqual(projectVerifiedCandidate(record, { nowIso: NOW }), {
      kind: 'rejected',
      reason: 'invalid_evidence',
      field,
    });
  }
});

test('mixed mock and live evidence cannot be labelled as either', () => {
  const record = placeRecord();
  record.name = [
    liveClaim('Adelaide Test Garden', {
      source: { kind: 'mock', sourceId: 'adelaide-fixture', authority: 'fixture' },
    }),
  ];
  assert.deepEqual(projectVerifiedCandidate(record, { nowIso: NOW }), {
    kind: 'rejected',
    reason: 'mixed_evidence_labels',
  });
});

test('AI-generated claims are never accepted as factual evidence', () => {
  const record = placeRecord();
  record.name = [
    liveClaim('Invented venue', {
      source: { kind: 'ai_generated', sourceId: 'language-model', authority: 'none' },
    }),
  ];
  assert.deepEqual(projectVerifiedCandidate(record, { nowIso: NOW }), {
    kind: 'rejected',
    reason: 'ai_generated_evidence',
    field: 'name',
  });
});

test('official authority does not override low factual confidence', () => {
  const record = placeRecord();
  record.availability = [liveClaim(true, { confidence: 'low' })];
  assert.deepEqual(projectVerifiedCandidate(record, { nowIso: NOW }), {
    kind: 'rejected',
    reason: 'insufficient_confidence',
    field: 'availability',
  });
});
