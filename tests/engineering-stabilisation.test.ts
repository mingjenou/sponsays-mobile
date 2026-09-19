import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { shouldNotifyValueWheelChange } from '../src/components/pickers/valueWheelSelection';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('ValueWheel suppresses an already-selected value and permits a material change', async () => {
  assert.equal(shouldNotifyValueWheelChange(45, 45), false);
  assert.equal(shouldNotifyValueWheelChange(45, 60), true);
  const source = await readFile(resolve(repositoryRoot, 'src/components/pickers/ValueWheelPicker.tsx'), 'utf8');
  assert.match(source, /lastNotifiedValue\.current, option\.value/);
  assert.match(source, /lastNotifiedValue\.current = option\.value;[\s\S]*onChange\(option\.value\)/);
});

test('filter modal cancels hidden and unmounted destination work and applies once', async () => {
  const source = await readFile(resolve(repositoryRoot, 'src/features/discovery/DiscoveryFilterModal.tsx'), 'utf8');
  assert.match(source, /if \(!visible\) \{[\s\S]*setExpandedEditor\(undefined\);[\s\S]*return;/);
  assert.match(source, /useEffect\(\(\) => \(\) => \{[\s\S]*destinationResolutionId\.current \+= 1;/);
  assert.match(source, /if \(!visible \|\| !destinationEditorOpen/);
  assert.match(source, /\[destinationEditorOpen, destinationState\.inputText, visible\]/);
  assert.match(source, /if \(applyInFlight\.current\) return;/);
  assert.match(source, /applyInFlight\.current = true;[\s\S]*onApply\(commitDiscoveryFilterDraft/);
});

test('modal render and unrelated local controls cannot invoke destination lookup', async () => {
  const source = await readFile(resolve(repositoryRoot, 'src/features/discovery/DiscoveryFilterModal.tsx'), 'utf8');
  assert.equal(source.match(/searchDestinations\(/g)?.length, 1);
  const searchEffect = source.slice(source.indexOf('if (!visible || !destinationEditorOpen'), source.indexOf('const selectedDateKey'));
  assert.match(searchEffect, /setTimeout/);
  assert.match(searchEffect, /clearTimeout\(timer\)/);
  assert.doesNotMatch(searchEffect, /customAvailabilityMinutes|customMaximumPriceLevel|customPartyCount/);
  assert.match(source, /type ExpandedCustomEditor = 'when' \| 'where' \| 'availability' \| 'budget' \| 'party'/);
});

test('development provider diagnostics remain manual authenticated actions', async () => {
  const source = await readFile(resolve(repositoryRoot, 'app/(tabs)/me.tsx'), 'utf8');
  const effects = [...source.matchAll(/useEffect\(\(\) => \{([\s\S]*?)\}, \[[^\]]*\]\);/g)]
    .map((match) => match[1])
    .join('\n');
  assert.doesNotMatch(effects, /runLiveWebSearchSmoke|runGlobalSearchValidation|runGlobalAroundMeValidation/);
  assert.match(source, /if \(!user\) return null/);
  assert.match(source, /\{__DEV__ \? \(/);
  assert.match(source, /onPress=\{\(\) => void handleWebSearchSmoke\(\)\}/);
  assert.match(source, /onPress=\{\(\) => void handleGlobalAroundMeValidation\(\)\}/);
});

test('filter rendering does not acquire Do candidates and Around Me keeps explicit refresh', async () => {
  const [doScreen, aroundMe] = await Promise.all([
    readFile(resolve(repositoryRoot, 'app/(tabs)/do.tsx'), 'utf8'),
    readFile(resolve(repositoryRoot, 'app/(tabs)/around-me.tsx'), 'utf8'),
  ]);
  const modalIntegration = doScreen.slice(doScreen.indexOf('<DiscoveryFilterModal'), doScreen.indexOf('/>', doScreen.indexOf('<DiscoveryFilterModal')) + 2);
  assert.doesNotMatch(
    modalIntegration,
    /discoverSurpriseCandidates|googleMapsIntelligenceProvider|ticketmasterEventIntelligenceProvider|makeRecommendation|acquireAroundMeViewport/,
  );
  assert.match(modalIntegration, /invalidateDiscoverySession\(nextFilters\.location\)/);
  assert.match(aroundMe, /onRegionChangeComplete=\{onRegionSettled\}/);
  assert.match(aroundMe, /onPress=\{refreshCurrentViewport\}/);
  assert.doesNotMatch(aroundMe, /SupabaseWebSearchGateway|runGlobalSearchValidation|runGlobalAroundMeValidation/);
});
