import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';

const source = (path: string) => readFile(resolve(path), 'utf8');

test('canonical live shell allows guest entry and the founder-reference question', async () => {
  const [welcome, tabs, doScreen] = await Promise.all([
    source('app/(auth)/welcome.tsx'),
    source('app/(tabs)/_layout.tsx'),
    source('app/(tabs)/do.tsx'),
  ]);

  assert.match(welcome, /SIGN IN TO SPONSAYS/);
  assert.doesNotMatch(welcome, /without an account|demo/i);
  assert.doesNotMatch(tabs, /Redirect href="\/\(auth\)\/welcome"/);
  assert.match(tabs, /key=\{screenScope\}/);
  assert.match(doScreen, /What should we do\?/);
  assert.doesNotMatch(doScreen, /ActivityIndicator/);
  assert.doesNotMatch(doScreen, /numeric match|match score|No account or location permission required/i);
});

test('acceptance crosses the action surface before Planned without duplicating domain state', async () => {
  const [doScreen, actionScreen, plannedDetail] = await Promise.all([
    source('app/(tabs)/do.tsx'),
    source('app/recommendation/[id].tsx'),
    source('app/planned/[id].tsx'),
  ]);

  assert.match(doScreen, /pathname: '\/recommendation\/\[id\]'[\s\S]*id: routeKey,[\s\S]*planId: planned\.id/);
  assert.match(doScreen, /buildPlannedExperience\([\s\S]*cachePlannedExperience/);
  assert.match(actionScreen, /YOU’RE GOING\./);
  assert.match(actionScreen, /label="GET DIRECTIONS"/);
  assert.match(actionScreen, /label="VIEW PLAN"/);
  assert.match(plannedDetail, /label="MARK AS DONE"/);
  assert.match(plannedDetail, /<FeedbackPanel/);
});

test('filters retain the paired wheel and full-width location with keyboard-safe modal behavior', async () => {
  const filters = await source('src/features/discovery/DiscoveryFilterModal.tsx');
  assert.match(filters, /<DateTimeWheelPicker/);
  assert.match(filters, /style=\{\[styles\.whereOption, styles\.whereOptionSelected\]\}/);
  assert.match(filters, /whereOption: \{ width: '100%'/);
  assert.match(filters, /<KeyboardAvoidingView/);
  assert.match(filters, /keyboardShouldPersistTaps="handled"/);
  assert.match(filters, /onRequestClose=\{onClose\}/);
});

test('shell handles keyboards, recovery, and Android back without weakening live discovery', async () => {
  const [container, doScreen, aroundMe, planned, memories] = await Promise.all([
    source('src/components/layout/ScreenContainer.tsx'),
    source('app/(tabs)/do.tsx'),
    source('app/(tabs)/around-me.tsx'),
    source('app/planned/index.tsx'),
    source('app/(tabs)/memories.tsx'),
  ]);

  assert.match(container, /keyboardDismissMode=/);
  assert.match(container, /keyboardShouldPersistTaps="handled"/);
  assert.match(doScreen, /BackHandler\.addEventListener\('hardwareBackPress'/);
  assert.match(aroundMe, /BackHandler\.addEventListener\('hardwareBackPress'/);
  assert.match(aroundMe, /Platform\.OS === 'android' \? SPONSAYS_AROUND_ME_MAP_STYLE : undefined/);
  assert.match(aroundMe, /Platform\.OS === 'ios' \? 'mutedStandard' : 'standard'/);
  assert.match(aroundMe, /Finding your current area…/);
  assert.match(planned, /Planned couldn’t refresh\.[\s\S]*TRY AGAIN/);
  assert.match(memories, /Memories couldn’t refresh\.[\s\S]*TRY AGAIN/);
});

test('manual provider diagnostics remain available as test modules but not in the founder shell', async () => {
  const [me, smoke, globalHarness] = await Promise.all([
    source('app/(tabs)/me.tsx'),
    source('src/features/discovery/searchIntelligence/liveWebSearchSmoke.ts'),
    source('src/features/discovery/globalLocationValidation.ts'),
  ]);

  assert.doesNotMatch(me, /Run Web Search Smoke Test|Global location validation|__DEV__/);
  assert.match(smoke, /runLiveWebSearchSmoke/);
  assert.match(globalHarness, /runGlobalSearchValidation/);
});
