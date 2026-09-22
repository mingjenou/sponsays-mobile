import assert from 'node:assert/strict';
import test from 'node:test';
import { colors } from '../src/theme/colors';

const channel = (value: number) => {
  const normalized = value / 255;
  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const values = hex.match(/[0-9a-f]{2}/gi)!.map((value) => channel(Number.parseInt(value, 16)));
  return (0.2126 * values[0]!) + (0.7152 * values[1]!) + (0.0722 * values[2]!);
};
const contrastRatio = (foreground: string, background: string) => (
  (Math.max(luminance(foreground), luminance(background)) + 0.05) /
  (Math.min(luminance(foreground), luminance(background)) + 0.05)
);

test('non-button blue brand marks retain an Ink foreground meeting WCAG AA', () => {
  assert.ok(contrastRatio(colors.brandForeground, colors.blue) >= 4.5);
});

test('white result category text remains readable on its dark-blue pill', () => {
  assert.ok(contrastRatio(colors.surface, colors.blueDark) >= 4.5);
});

test('the founder-selected Option 1 palette remains exact', () => {
  assert.equal(colors.blue, '#5BA7FF');
  assert.equal(colors.creamDeep, '#FFF6E6');
  assert.equal(colors.charcoal, '#1F1F23');
  assert.equal(colors.coral, '#FF6B57');
  assert.equal(colors.mist, '#E6E9EE');
});

test('supporting foregrounds meet WCAG AA on active light surfaces', () => {
  for (const surface of [colors.surface, colors.cream, colors.creamDeep]) {
    assert.ok(contrastRatio(colors.charcoalMuted, surface) >= 4.5);
    assert.ok(contrastRatio(colors.blueDark, surface) >= 4.5);
    assert.ok(contrastRatio(colors.coralText, surface) >= 4.5);
  }
});
