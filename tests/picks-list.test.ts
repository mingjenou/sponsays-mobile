import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { cachePlannedExperience, listCachedPlannedExperiences } from '../src/features/planned/plannedCache';
import type { PlannedExperience } from '../src/features/planned/types';

const plan = (id: string, userId: string): PlannedExperience => ({
  id,
  userId,
  externalPlaceId: `place-${id}`,
  provider: 'google_places',
  candidateKind: 'PLACE',
  placeName: `Pick ${id}`,
  plannedFor: '2030-08-20T09:00:00.000Z',
  status: 'planned',
  reminderOffsetMinutes: null,
  createdAt: '2030-08-01T00:00:00.000Z',
  updatedAt: '2030-08-01T00:00:00.000Z',
});

test('Picks replaces Saved in tabs and remains a chosen-activity list', async () => {
  const [tabs, picks, me] = await Promise.all([
    readFile('app/(tabs)/_layout.tsx', 'utf8'),
    readFile('app/(tabs)/picks.tsx', 'utf8'),
    readFile('app/(tabs)/me.tsx', 'utf8'),
  ]);

  assert.match(tabs, /name="picks" options=\{\{ title: 'Picks' \}\}/);
  assert.match(tabs, /picks: \['sparkles', 'sparkles-outline'\]/);
  assert.match(tabs, /name="memories" options=\{\{ href: null \}\}/);
  assert.match(picks, /getMyPlannedExperiences\(\)/);
  assert.match(picks, /listCachedPlannedExperiences\(user\.id\)/);
  assert.match(picks, /Places and activities you’ve decided to do\./);
  assert.match(picks, /icon="sparkles-outline"[\s\S]*title="Nothing picked yet\."/);
  assert.doesNotMatch(picks, /Choose I.?M IN|Choose an experience|it will appear here/);
  assert.doesNotMatch(picks, /DiscoveryFilterModal|stageMapHomeDecision|TextInput|Show me another/);
  assert.match(me, /accessibilityLabel="View Saved experiences"/);
  assert.match(me, /router\.push\('\/\(tabs\)\/memories'\)/);
});

test('the local Picks cache remains private to the authenticated user', () => {
  const first = plan('picks-user-a', 'user-a');
  const second = plan('picks-user-b', 'user-b');
  cachePlannedExperience(first);
  cachePlannedExperience(second);

  assert.deepEqual(listCachedPlannedExperiences('user-a').map(({ id }) => id), [first.id]);
  assert.deepEqual(listCachedPlannedExperiences('user-b').map(({ id }) => id), [second.id]);
});
