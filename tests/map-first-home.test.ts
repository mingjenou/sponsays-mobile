import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import { readMapHomeDecision, stageMapHomeDecision } from '../src/features/discovery/mapHomeDecisionDraft';
import { createDefaultDiscoveryFilters } from '../src/features/discovery/options';

const source = (path: string) => readFile(resolve(path), 'utf8');

test('authenticated tabs land on the map-first Explore surface', async () => {
  const [tabs, signIn, entryRoute] = await Promise.all([
    source('app/(tabs)/_layout.tsx'),
    source('app/(auth)/sign-in.tsx'),
    source('src/features/auth/entryRoute.ts'),
  ]);
  assert.match(tabs, /initialRouteName="around-me"/);
  assert.match(tabs, /name="around-me" options=\{\{ title: 'Explore' \}\}/);
  assert.match(tabs, /name="picks" options=\{\{ title: 'Picks' \}\}/);
  assert.match(tabs, /name="do" options=\{\{ href: null \}\}/);
  assert.match(signIn, /router\.replace\('\/\(tabs\)\/around-me'\)/);
  assert.match(entryRoute, /hasAuthenticatedUser \? '\/\(tabs\)\/around-me'/);
});

test('map home keeps search, filters, coral decision action, and native selected pins together', async () => {
  const mapHome = await source('app/(tabs)/around-me.tsx');
  assert.match(mapHome, /Explore Nearby/);
  assert.match(mapHome, /placeholder="What feels good right now\?"/);
  assert.match(mapHome, /accessibilityLabel="Open filters"/);
  assert.match(mapHome, /applyLabel="SponSays"/);
  assert.match(mapHome, /presentation="map-overlay"/);
  assert.match(mapHome, /label="SponSays"/);
  assert.match(mapHome, /pinColor=\{mapState\.selectedCandidateId === identity \? colors\.coral : colors\.blue\}/);
  assert.match(mapHome, /stageMapHomeDecision\(query, nextFilters\)/);
});

test('map home follows the reference composition without legacy overlay clutter', async () => {
  const mapHome = await source('app/(tabs)/around-me.tsx');
  assert.match(mapHome, /<ScreenContainer keyboardAware scroll=\{false\}/);
  assert.ok(mapHome.indexOf('<View style={styles.homeHeader}>') < mapHome.indexOf('<View style={styles.mapStage}>'));
  assert.match(mapHome, /accessibilityLabel="Update current location and reload nearby results"/);
  assert.doesNotMatch(mapHome, /filterSummary|Tap a pin to explore|headerOverlay|Open or happening now/);
});

test('map decision handoff clones filters and remains idempotent during development renders', () => {
  const filters = createDefaultDiscoveryFilters(new Date('2030-08-20T00:00:00.000Z'));
  const id = stageMapHomeDecision('live music', filters);
  const consumed = readMapHomeDecision(id);

  assert.equal(consumed?.query, 'live music');
  assert.deepEqual(consumed?.filters, filters);
  assert.notEqual(consumed?.filters, filters);
  assert.notEqual(consumed?.filters.location, filters.location);
  assert.deepEqual(readMapHomeDecision(id), consumed);
});

test('the Explore SponSays action enters deciding immediately and starts the existing one-result engine', async () => {
  const [mapHome, rootLayout, decisionRoute] = await Promise.all([
    source('app/(tabs)/around-me.tsx'),
    source('app/_layout.tsx'),
    source('app/decision.tsx'),
  ]);
  const doScreen = await source('app/(tabs)/do.tsx');
  assert.match(mapHome, /label="SponSays"[\s\S]*onPress=\{\(\) => launchDecision\(\)\}/);
  assert.match(mapHome, /pathname: '\/decision'/);
  assert.match(rootLayout, /name="decision"[\s\S]*presentation: 'transparentModal'/);
  assert.match(rootLayout, /contentStyle: \{ backgroundColor: 'transparent' \}/);
  assert.match(decisionRoute, /export \{ default \} from '\.\/\(tabs\)\/do'/);
  assert.match(doScreen, /readMapHomeDecision\(mapDecisionId\)/);
  assert.match(doScreen, /useState<DecisionStatus>\(\(\) => initialDecision \? 'deciding' : 'idle'\)/);
  assert.match(doScreen, /const initialDecisionTimer = setTimeout\(\(\) => void decide\(\), 0\)/);
  assert.match(doScreen, /return \(\) => clearTimeout\(initialDecisionTimer\)/);
  assert.doesNotMatch(doScreen, /initialDecisionStarted/);
  assert.match(doScreen, /<BlurView[\s\S]*blurMethod="dimezisBlurViewSdk31Plus"/);
  assert.match(doScreen, /<View accessibilityViewIsModal style=\{styles\.overlayWindow\}>/);
  assert.match(doScreen, /if \(initialDecision\) router\.back\(\)/);
  assert.doesNotMatch(doScreen, /router\.replace\('\/\(tabs\)\/around-me'\)/);
  assert.equal((doScreen.match(/<RevealCard/g) ?? []).length, 1);
  assert.match(doScreen, /label="View Experience"/);
  assert.match(doScreen, /accessibilityLabel="Show me another"/);
});
