import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const base = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const shared = readFileSync(new URL('../src/converge-design-system.css', import.meta.url), 'utf8');
function tokens(css, selector) {
  const escaped = selector.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  const result = {};
  for (const match of css.matchAll(new RegExp(escaped + '\\s*\\{([^}]+)\\}', 'g'))) {
    for (const token of match[1].matchAll(/(--[\w-]+)\s*:\s*(#[\da-f]{6})\s*;/gi)) result[token[1]] = token[2];
  }
  return result;
}
function luminance(hex) {
  const channels = hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(a, b) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}
const light = { ...tokens(base, ':root'), ...tokens(shared, ':root') };
const dark = { ...light, ...tokens(base, '.dark'), ...tokens(shared, '.dark') };
for (const [name, theme] of [['light', light], ['dark', dark]]) {
  for (const [foreground, background] of [
    ['--ui-on-solid', '--ui-solid'], ['--ui-on-solid', '--ui-solid-hover'],
    ['--cv-ink', '--cv-canvas'], ['--cv-ink-muted', '--cv-canvas'],
    ['--cv-ink-subtle', '--cv-canvas'], ['--ui-accent-text', '--cv-canvas']
  ]) {
    assert.ok(theme[foreground] && theme[background], name + ' missing token');
    const ratio = contrast(theme[foreground], theme[background]);
    assert.ok(ratio >= 4.5, name + ' ' + foreground + ' on ' + background + ' contrast ' + ratio.toFixed(2));
  }
}
console.log('Design token contrast checks passed for light and dark themes.');
