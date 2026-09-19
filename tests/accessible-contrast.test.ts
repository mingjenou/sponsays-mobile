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

test('active coral and blue controls use an Ink foreground meeting WCAG AA', () => {
  assert.ok(contrastRatio(colors.brandForeground, colors.coral) >= 4.5);
  assert.ok(contrastRatio(colors.brandForeground, colors.blue) >= 4.5);
});

test('the founder-selected soft coral palette remains exact', () => {
  assert.equal(colors.blue, '#2BA79B');
  assert.equal(colors.yellow, '#A9C7B0');
  assert.equal(colors.coral, '#FFB38A');
  assert.equal(colors.creamDeep, '#FFF4E9');
  assert.equal(colors.charcoal, '#1F2937');
});

test('supporting foregrounds meet WCAG AA on active light surfaces', () => {
  for (const surface of [colors.surface, colors.cream, colors.creamDeep]) {
    assert.ok(contrastRatio(colors.charcoalMuted, surface) >= 4.5);
    assert.ok(contrastRatio(colors.blueDark, surface) >= 4.5);
    assert.ok(contrastRatio(colors.coralText, surface) >= 4.5);
  }
});
