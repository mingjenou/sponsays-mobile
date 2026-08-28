import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { colors } from '../src/theme/colors';

const channel = (value: number) => {
  const normalized = value / 255;
  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string) => {
  const values = hex.match(/[0-9a-f]{2}/gi)!.map((value) => channel(Number.parseInt(value, 16)));
  const red = values[0]!;
  const green = values[1]!;
  const blue = values[2]!;
  return (0.2126 * red) + (0.7152 * green) + (0.0722 * blue);
};

const contrastRatio = (foreground: string, background: string) => {
  const foregroundLuminance = luminance(foreground);
  const backgroundLuminance = luminance(background);
  return (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) /
    (Math.min(foregroundLuminance, backgroundLuminance) + 0.05);
};

test('active brand controls use an Ink foreground that meets WCAG AA for normal text', async () => {
  assert.ok(contrastRatio(colors.brandForeground, colors.coral) >= 4.5);
  assert.ok(contrastRatio(colors.brandForeground, colors.blue) >= 4.5);
  const [primaryButton, aroundMe, doScreen] = await Promise.all([
    readFile('src/components/buttons/PrimaryButton.tsx', 'utf8'),
    readFile('app/(tabs)/around-me.tsx', 'utf8'),
    readFile('app/(tabs)/do.tsx', 'utf8'),
  ]);
  assert.match(primaryButton, /label: \{ \.\.\.typography\.button, color: colors\.brandForeground \}/);
  assert.match(aroundMe, /planActionText: \{ \.\.\.typography\.button, color: colors\.brandForeground/);
  assert.match(doScreen, /categoryText: \{ \.\.\.typography\.eyebrow, color: colors\.brandForeground/);
});

test('shared supporting text meets WCAG AA on every active light surface', () => {
  for (const surface of [colors.surface, colors.cream, colors.creamDeep]) {
    assert.ok(contrastRatio(colors.charcoalMuted, surface) >= 4.5);
    assert.ok(contrastRatio(colors.blueDark, surface) >= 4.5);
    assert.ok(contrastRatio(colors.coralText, surface) >= 4.5);
  }
});
