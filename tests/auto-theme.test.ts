import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLOR_THEME, DARK_THEME, WHITE_THEME, parseThemeRequest, themeForBackground } from '../src/lib/theme.js';
import { backgroundFromColorFgbg, isLightColor, parseOsc11 } from '../src/lib/terminal.js';

test('parseThemeRequest defaults to auto and reads explicit modes', () => {
  assert.equal(parseThemeRequest([], undefined), 'auto');
  assert.equal(parseThemeRequest(['--theme=auto']), 'auto');
  assert.equal(parseThemeRequest(['--theme', 'auto']), 'auto');
  assert.equal(parseThemeRequest(['-t', 'auto']), 'auto');
  assert.equal(parseThemeRequest([], 'auto'), 'auto');
  assert.equal(parseThemeRequest(['--theme=color']), 'color');
  assert.equal(parseThemeRequest(['--theme', 'dark']), 'dark');
  assert.equal(parseThemeRequest(['-t', 'white']), 'white');
  assert.equal(parseThemeRequest([], 'white'), 'white');
});

test('parseThemeRequest: unknown values fall back to auto, argv wins over env', () => {
  assert.equal(parseThemeRequest(['--theme=garbage']), 'auto');
  assert.equal(parseThemeRequest([], 'garbage'), 'auto');
  assert.equal(parseThemeRequest(['--theme=dark'], 'white'), 'dark');
  assert.equal(parseThemeRequest(['--theme=auto'], 'color'), 'auto');
});

test('themeForBackground syncs the mono mode to the terminal', () => {
  assert.equal(themeForBackground('light'), WHITE_THEME);
  assert.equal(themeForBackground('dark'), DARK_THEME);
  assert.notEqual(themeForBackground('light'), COLOR_THEME);
});

test('parseOsc11 reads 1–4 digit hex components', () => {
  assert.deepEqual(parseOsc11('\x1b]11;rgb:0000/0000/0000\x07'), [0, 0, 0]);
  assert.deepEqual(parseOsc11('\x1b]11;rgb:ffff/ffff/ffff\x1b\\'), [1, 1, 1]);
  const mid = parseOsc11('\x1b]11;rgb:80/80/80');
  assert.ok(mid && Math.abs(mid[0] - 128 / 255) < 1e-9);
  assert.equal(parseOsc11('no colour here'), null);
  assert.equal(parseOsc11('\x1b]11;rgb:zzzz/0000/0000'), null);
});

test('isLightColor separates white from black backgrounds', () => {
  assert.equal(isLightColor([1, 1, 1]), true);
  assert.equal(isLightColor([0, 0, 0]), false);
  assert.equal(isLightColor([0.93, 0.93, 0.93]), true);   // typical light theme
  assert.equal(isLightColor([0.12, 0.12, 0.12]), false);  // typical dark theme
});

test('backgroundFromColorFgbg reads the last field', () => {
  assert.equal(backgroundFromColorFgbg('15;0'), 'dark');
  assert.equal(backgroundFromColorFgbg('0;15'), 'light');
  assert.equal(backgroundFromColorFgbg('7'), 'light');
  assert.equal(backgroundFromColorFgbg('8'), 'dark');
  assert.equal(backgroundFromColorFgbg(undefined), null);
  assert.equal(backgroundFromColorFgbg(''), null);
  assert.equal(backgroundFromColorFgbg('15;99'), null);
});
