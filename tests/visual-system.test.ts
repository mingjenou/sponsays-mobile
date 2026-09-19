import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { controlHeights, iconSizes } from '../src/theme/sizing';
import { fontFamilies, typography } from '../src/theme/typography';

const directory = dirname(fileURLToPath(import.meta.url));
const source = (path: string) => readFile(resolve(directory, path), 'utf8');

test('global typography uses the Inter family and the compact Option 1 hierarchy', () => {
  assert.equal(fontFamilies.regular, 'Inter_400Regular');
  assert.equal(fontFamilies.extrabold, 'Inter_800ExtraBold');
  assert.equal(typography.display.fontSize, 30);
  assert.equal(typography.heading1.fontSize, 27);
  assert.equal(typography.heading2.fontSize, 20);
  assert.equal(typography.body.fontSize, 16);
  assert.equal(typography.caption.fontSize, 13);
  assert.equal(typography.button.fontSize, 16);
  assert.equal(typography.eyebrow.textTransform, 'uppercase');
});

test('shared component sizing defines accessible primary, secondary, input, icon, and metadata controls', () => {
  assert.deepEqual(controlHeights, { compact: 40, secondary: 46, input: 50, primary: 54, icon: 44, metadata: 38 });
  assert.equal(iconSizes.tab, 23);
});

test('shared button variants use the common height tokens and preserve accessibility labels', async () => {
  const [primary, secondary] = await Promise.all([
    source('../src/components/buttons/PrimaryButton.tsx'),
    source('../src/components/buttons/TextButton.tsx'),
  ]);
  assert.match(primary, /tone\?: 'coral' \| 'charcoal'/);
  assert.match(primary, /minHeight: controlHeights\.primary/);
  assert.match(primary, /borderRadius: radius\.pill/);
  assert.match(primary, /accessibilityLabel=\{label\}/);
  assert.match(primary, /backgroundColor: colors\.actionCoral/);
  assert.match(primary, /label: \{ \.\.\.typography\.button, color: colors\.surface \}/);
  assert.match(secondary, /minHeight: controlHeights\.secondary/);
  assert.match(secondary, /accessibilityRole="button"/);
});

test('shared input and icon sizing reaches the audited screens without removing labels', async () => {
  const [root, signIn, settings, doScreen, filters, tabs] = await Promise.all([
    source('../app/_layout.tsx'),
    source('../app/(auth)/sign-in.tsx'),
    source('../app/settings/index.tsx'),
    source('../app/(tabs)/do.tsx'),
    source('../src/features/discovery/DiscoveryFilterModal.tsx'),
    source('../app/(tabs)/_layout.tsx'),
  ]);
  assert.match(root, /Inter_400Regular/);
  assert.match(root, /Inter_800ExtraBold/);
  assert.match(signIn, /accessibilityLabel="Email"/);
  assert.match(signIn, /minHeight: controlHeights\.input/);
  assert.match(settings, /accessibilityLabel=\{label\}/);
  assert.match(settings, /minHeight: controlHeights\.input/);
  assert.match(doScreen, /minHeight: controlHeights\.input/);
  assert.match(filters, /minHeight: controlHeights\.input/);
  assert.match(tabs, /size=\{iconSizes\.tab\}/);
});

test('major recommendation typography no longer uses the oversized prototype overrides', async () => {
  const [doScreen, planned, recommendation] = await Promise.all([
    source('../app/(tabs)/do.tsx'),
    source('../app/planned/[id].tsx'),
    source('../app/recommendation/[id].tsx'),
  ]);
  assert.doesNotMatch(doScreen, /heroTitle:[^\n]*fontSize: 40/);
  assert.match(doScreen, /cardTitle: \{ \.\.\.typography\.recommendationTitle/);
  assert.match(planned, /title: \{ \.\.\.typography\.recommendationTitle/);
  assert.match(recommendation, /title: \{ \.\.\.typography\.recommendationTitle/);
});
