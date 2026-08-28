import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, 'assets/markers');
mkdirSync(output, { recursive: true });

const colors = {
  transparent: [0, 0, 0, 0],
  blue: [46, 130, 230, 255],
  coral: [255, 107, 87, 255],
  cream: [255, 252, 247, 255],
  ink: [31, 31, 35, 255],
  white: [255, 255, 255, 255],
};

const definitions = {
  restaurant: ['coral', 'restaurant'],
  wine: ['coral', 'wine'],
  cafe: ['coral', 'cafe'],
  'color-palette': ['blue', 'palette'],
  film: ['cream', 'film'],
  'musical-notes': ['cream', 'music'],
  leaf: ['blue', 'leaf'],
  'game-controller': ['cream', 'game'],
  'bag-handle': ['blue', 'bag'],
  camera: ['blue', 'camera'],
  calendar: ['coral', 'calendar'],
  location: ['blue', 'location'],
};

const createCanvas = (scale) => {
  const png = new PNG({ width: 64 * scale, height: 64 * scale });
  png.data.fill(0);
  return png;
};

const pixel = (png, x, y, color) => {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const index = (y * png.width + x) * 4;
  png.data[index] = color[0]; png.data[index + 1] = color[1];
  png.data[index + 2] = color[2]; png.data[index + 3] = color[3];
};

const circle = (png, scale, cx, cy, radius, color) => {
  const centerX = cx * scale, centerY = cy * scale, scaledRadius = radius * scale;
  for (let y = Math.floor(centerY - scaledRadius); y <= Math.ceil(centerY + scaledRadius); y += 1) {
    for (let x = Math.floor(centerX - scaledRadius); x <= Math.ceil(centerX + scaledRadius); x += 1) {
      if ((x + 0.5 - centerX) ** 2 + (y + 0.5 - centerY) ** 2 <= scaledRadius ** 2) pixel(png, x, y, color);
    }
  }
};

const rect = (png, scale, x, y, width, height, color) => {
  const left = Math.round(x * scale), top = Math.round(y * scale);
  const right = Math.round((x + width) * scale), bottom = Math.round((y + height) * scale);
  for (let py = top; py < bottom; py += 1) for (let px = left; px < right; px += 1) pixel(png, px, py, color);
};

const line = (png, scale, x1, y1, x2, y2, thickness, color) => {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * scale;
  for (let index = 0; index <= steps; index += 1) {
    const ratio = steps ? index / steps : 0;
    circle(png, scale, x1 + (x2 - x1) * ratio, y1 + (y2 - y1) * ratio, thickness / 2, color);
  }
};

const icon = (png, scale, kind, color) => {
  if (kind === 'restaurant') {
    line(png, scale, 26, 25, 26, 43, 3, color); line(png, scale, 23, 25, 23, 32, 2, color);
    line(png, scale, 29, 25, 29, 32, 2, color); line(png, scale, 23, 32, 29, 32, 2, color);
    line(png, scale, 38, 25, 38, 43, 3, color); line(png, scale, 35, 25, 38, 34, 3, color);
  } else if (kind === 'wine') {
    line(png, scale, 26, 25, 29, 34, 2, color); line(png, scale, 38, 25, 35, 34, 2, color);
    line(png, scale, 29, 34, 35, 34, 2, color); line(png, scale, 32, 34, 32, 42, 2, color); line(png, scale, 27, 42, 37, 42, 2, color);
  } else if (kind === 'cafe') {
    rect(png, scale, 24, 29, 14, 11, color); circle(png, scale, 39, 34, 5, color); circle(png, scale, 39, 34, 2, colors.transparent);
    line(png, scale, 23, 42, 41, 42, 2, color); line(png, scale, 27, 25, 27, 28, 2, color); line(png, scale, 33, 24, 33, 28, 2, color);
  } else if (kind === 'palette') {
    circle(png, scale, 32, 34, 12, color); circle(png, scale, 38, 38, 4, colors.blue);
    circle(png, scale, 28, 29, 2, colors.coral); circle(png, scale, 34, 27, 2, colors.coral); circle(png, scale, 26, 35, 2, colors.coral);
  } else if (kind === 'film') {
    rect(png, scale, 23, 27, 18, 15, color); rect(png, scale, 26, 30, 12, 9, colors.cream);
    for (const y of [29, 37]) for (const x of [24, 39]) rect(png, scale, x, y, 2, 3, colors.coral);
  } else if (kind === 'music') {
    line(png, scale, 31, 26, 31, 39, 3, color); line(png, scale, 31, 26, 40, 24, 3, color); line(png, scale, 40, 24, 40, 36, 3, color);
    circle(png, scale, 27, 40, 4, color); circle(png, scale, 36, 37, 4, color);
  } else if (kind === 'leaf') {
    circle(png, scale, 33, 32, 10, color); circle(png, scale, 27, 37, 7, color);
    line(png, scale, 24, 43, 39, 26, 2, colors.blue);
  } else if (kind === 'game') {
    rect(png, scale, 23, 30, 18, 11, color); circle(png, scale, 25, 39, 4, color); circle(png, scale, 39, 39, 4, color);
    line(png, scale, 27, 34, 33, 34, 2, colors.cream); line(png, scale, 30, 31, 30, 37, 2, colors.cream);
    circle(png, scale, 36, 33, 1.5, colors.cream); circle(png, scale, 39, 36, 1.5, colors.cream);
  } else if (kind === 'bag') {
    rect(png, scale, 24, 31, 16, 13, color); line(png, scale, 28, 31, 28, 27, 2, color);
    line(png, scale, 28, 27, 36, 27, 2, color); line(png, scale, 36, 27, 36, 31, 2, color);
  } else if (kind === 'camera') {
    rect(png, scale, 22, 29, 20, 14, color); rect(png, scale, 27, 26, 9, 4, color);
    circle(png, scale, 32, 36, 5, colors.blue); circle(png, scale, 32, 36, 2, color);
  } else if (kind === 'calendar') {
    rect(png, scale, 23, 27, 18, 16, color); rect(png, scale, 25, 32, 14, 9, colors.coral);
    line(png, scale, 27, 24, 27, 30, 2, color); line(png, scale, 37, 24, 37, 30, 2, color);
    rect(png, scale, 28, 34, 3, 3, color); rect(png, scale, 34, 34, 3, 3, color);
  } else {
    circle(png, scale, 32, 31, 9, color); circle(png, scale, 32, 31, 4, colors.blue);
    for (let y = 35; y <= 45; y += 1) {
      const half = Math.max(0, Math.round((45 - y) / 2));
      rect(png, scale, 32 - half, y, half * 2 + 1, 1, color);
    }
  }
};

const render = (name, fillName, iconName, selected, scale) => {
  const png = createCanvas(scale);
  const fill = colors[fillName];
  const iconColor = fillName === 'cream' ? colors.coral : colors.white;
  circle(png, scale, 32, 34, selected ? 23 : 22, selected ? colors.ink : colors.white);
  circle(png, scale, 32, 34, selected ? 19 : 19, selected ? colors.white : fill);
  if (selected) circle(png, scale, 32, 34, 16, fill);
  icon(png, scale, iconName, iconColor);
  const suffix = scale === 1 ? '' : `@${scale}x`;
  writeFileSync(resolve(output, `${name}${selected ? '-selected' : ''}${suffix}.png`), PNG.sync.write(png));
};

for (const [name, [fill, iconName]] of Object.entries(definitions)) {
  for (const selected of [false, true]) for (const scale of [1, 2, 3]) render(name, fill, iconName, selected, scale);
}
