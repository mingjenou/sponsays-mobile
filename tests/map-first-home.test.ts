import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import { readMapHomeDecision, stageMapHomeDecision } from '../src/features/discovery/mapHomeDecisionDraft';
import { createDefaultDiscoveryFilters } from '../src/features/discovery/options';

const source = (path: string) => readFile(resolve(path), 'utf8');

test('authenticated tabs land on search-first Explore with a separate Around Me map', async () => {
  const [tabs, signIn, entryRoute, me] = await Promise.all([
    source('app/(tabs)/_layout.tsx'),
    source('app/(auth)/sign-in.tsx'),
    source('src/features/auth/entryRoute.ts'),
    source('app/(tabs)/me.tsx'),
  ]);
  assert.match(tabs, /unstable_settings[\s\S]*initialRouteName: 'do'/);
  assert.match(tabs, /name="do" options=\{\{ title: 'Explore' \}\}/);
  assert.match(tabs, /name="around-me" options=\{\{ title: 'Around Me' \}\}/);
  assert.match(tabs, /name="picks" options=\{\{ title: 'Picks' \}\}/);
  assert.match(tabs, /name="memories" options=\{\{ href: null \}\}/);
  assert.match(signIn, /router\.replace\('\/\(tabs\)\/do'\)/);
  assert.match(entryRoute, /getInitialRoute = \(\) => '\/\(tabs\)\/do'/);
  assert.match(me, /SAVED[\s\S]*router\.push\('\/\(tabs\)\/memories'\)/);
});

test('Explore keeps search, filters and one decision while Around Me keeps native pins', async () => {
  const [explore, aroundMe] = await Promise.all([
    source('app/(tabs)/do.tsx'),
    source('app/(tabs)/around-me.tsx'),
  ]);
  assert.match(explore, /What should we do\?/);
  assert.match(explore, /Give me an idea, or leave it blank and let me surprise you\./);
  assert.match(explore, /placeholder="Search an idea\.\.\."/);
  assert.match(explore, /accessibilityLabel="Filters"/);
  assert.match(explore, /<DiscoveryFilterModal/);
  assert.match(explore, /label="SponSays"/);
  assert.match(explore, /One recommendation\. That’s the point\./);
  assert.match(explore, /Real places when live discovery is configured/);
  assert.match(explore, /Location is requested only when you SponSay/);
  assert.doesNotMatch(explore, /locationPill/);
  assert.ok(explore.indexOf('label="SponSays"') < explore.indexOf('<Text style={styles.actionNote}>'));
  assert.ok(explore.indexOf('<Text style={styles.actionNote}>') < explore.indexOf('<View style={styles.discoveryCard}>'));
  assert.doesNotMatch(explore, /<MapView/);
  assert.match(aroundMe, /pinColor=\{mapState\.selectedCandidateId === identity \? colors\.coral : colors\.blue\}/);
  assert.doesNotMatch(aroundMe, /<TextInput|<DiscoveryFilterModal|label="SponSays"/);
});

test('Around Me preserves location refresh and selected pin presentation', async () => {
  const aroundMe = await source('app/(tabs)/around-me.tsx');
  assert.match(aroundMe, /<ScreenContainer scroll=\{false\}/);
  assert.ok(aroundMe.indexOf('<View style={styles.homeHeader}>') < aroundMe.indexOf('<View style={styles.mapStage}>'));
  assert.match(aroundMe, /accessibilityLabel="Update current location and reload nearby results"/);
  assert.match(aroundMe, /<CandidateSourceSummary candidate=\{selected\} compact descriptionNumberOfLines=\{3\} showAction=\{false\}/);
  assert.doesNotMatch(aroundMe, /filterSummary|Tap a pin to explore|headerOverlay|Open or happening now/);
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

test('the Explore SponSays action enters the existing one-result engine', async () => {
  const [aroundMe, doScreen] = await Promise.all([
    source('app/(tabs)/around-me.tsx'),
    source('app/(tabs)/do.tsx'),
  ]);
  assert.match(doScreen, /label="SponSays"[\s\S]*onPress=\{\(\) => void decide\(\)\}/);
  assert.match(doScreen, /readMapHomeDecision\(mapDecisionId\)/);
  assert.match(doScreen, /useState<DecisionStatus>\(\(\) => initialDecision \? 'deciding' : 'idle'\)/);
  assert.doesNotMatch(aroundMe, /pathname: '\/decision'|stageMapHomeDecision/);
  assert.equal((doScreen.match(/<RevealCard/g) ?? []).length, 1);
  assert.match(doScreen, /label="View Experience"/);
  assert.match(doScreen, /accessibilityLabel="Show me another"/);
});

test('Explore deciding state keeps only the deciding text and hides provider messages', async () => {
  const doScreen = await source('app/(tabs)/do.tsx');
  assert.match(doScreen, /<Text style=\{styles\.decidingTitle\}>SponSays is deciding…<\/Text>/);
  assert.doesNotMatch(doScreen, /One good call\. No shortlist\.|decidingCopy/);
  assert.match(doScreen, /providerMessage && status !== 'provider-error' && status !== 'deciding'/);
});

test('Explore result has no category pill and puts the options menu beside the title', async () => {
  const doScreen = await source('app/(tabs)/do.tsx');
  assert.doesNotMatch(doScreen, /categoryPill|categoryText/);
  assert.match(doScreen, /<View style=\{styles\.cardHeadingRow\}>[\s\S]*?<Text style=\{styles\.cardTitle\}>\{place\.name\}<\/Text>[\s\S]*?<RecommendationModerationActions/);
  assert.match(doScreen, /cardHeadingRow: \{ flexDirection: 'row'/);
  assert.match(doScreen, /resultContent: \{ alignItems: 'center', paddingTop: spacing\.sm \}/);
});

test('Explore result introduction is the single SPONSAYS label', async () => {
  const doScreen = await source('app/(tabs)/do.tsx');
  assert.match(doScreen, /<Text style=\{styles\.resultEyebrow\}>SPONSAYS…<\/Text>/);
  assert.doesNotMatch(doScreen, /SPONSAYS SAYS|This is the one|resultTitle/);
});

test('the result ends at Show me another without a replacement caption', async () => {
  const doScreen = await source('app/(tabs)/do.tsx');
  assert.match(doScreen, /accessibilityLabel="Show me another"/);
  assert.doesNotMatch(doScreen, /replacementCopy|replacementText|Not feeling it\? I can make another call/);
});
