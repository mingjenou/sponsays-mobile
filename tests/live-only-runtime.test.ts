import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = (path: string) => readFile(resolve(root, path), 'utf8');

test('guest entry keeps demo data out and protects personal routes', async () => {
  const [welcome, signIn, tabs, recommendation, planned, plannedDetail, settings] = await Promise.all([
    source('app/(auth)/welcome.tsx'),
    source('app/(auth)/sign-in.tsx'),
    source('app/(tabs)/_layout.tsx'),
    source('app/recommendation/[id].tsx'),
    source('app/planned/index.tsx'),
    source('app/planned/[id].tsx'),
    source('app/settings/index.tsx'),
  ]);

  assert.doesNotMatch(`${welcome}\n${signIn}`, /Try the Adelaide demo|Continue in demo mode|without an account/i);
  assert.match(welcome, /disabled=\{!isConfigured\}/);
  assert.match(welcome, /Continue as guest/);
  assert.doesNotMatch(tabs, /Redirect/);
  for (const protectedRoute of [recommendation, planned, plannedDetail, settings]) {
    assert.match(protectedRoute, /Redirect href="\/\(auth\)\/welcome"/);
  }
});

test('runtime discovery cannot import or construct mock Adelaide candidates', async () => {
  const runtime = (await Promise.all([
    source('app/(tabs)/do.tsx'),
    source('app/(tabs)/around-me.tsx'),
    source('app/recommendation/[id].tsx'),
    source('src/features/discovery/locationService.ts'),
    source('src/features/discovery/authDiscoveryState.ts'),
  ])).join('\n');

  assert.doesNotMatch(runtime, /@\/src\/mocks|ADELAIDE_PLACES|ADELAIDE_DEMO_LOCATION|Adelaide Demo|set-demo|saveDemo/);
  assert.match(runtime, /resolveDiscoverySearchContext/);
  assert.match(runtime, /acquireAroundMeViewport/);
});
