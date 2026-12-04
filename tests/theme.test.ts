import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANSI_COLORS, COLOR_SLOTS, COLOR_THEME, DARK_THEME, THEME_NAMES, UNICODE_GLYPHS, WHITE_THEME,
  getTheme, isAnsiColor, isThemeName, nextTheme, parseTheme, resolveColor, slotColor, tileColor,
} from '../src/lib/theme.js';

test('getTheme returns each mode and falls back to color', () => {
  assert.equal(getTheme('color'), COLOR_THEME);
  assert.equal(getTheme('white'), WHITE_THEME);
  assert.equal(getTheme('dark'), DARK_THEME);
});

test('isThemeName accepts the three modes only', () => {
  assert.deepEqual(THEME_NAMES, ['white', 'dark', 'color']);
  for (const n of THEME_NAMES) assert.ok(isThemeName(n));
  assert.ok(!isThemeName('hive'));
  assert.ok(!isThemeName('neon'));
  assert.ok(!isThemeName(''));
});

test('nextTheme cycles white → dark → color and wraps', () => {
  assert.equal(nextTheme('white'), 'dark');
  assert.equal(nextTheme('dark'), 'color');
  assert.equal(nextTheme('color'), 'white');
});

test('parseTheme reads --theme=, --theme, -t and QTOP_THEME', () => {
  assert.equal(parseTheme(['--theme=white']), WHITE_THEME);
  assert.equal(parseTheme(['--theme', 'dark']), DARK_THEME);
  assert.equal(parseTheme(['-t', 'white']), WHITE_THEME);
  assert.equal(parseTheme([], 'dark'), DARK_THEME);
});

test('parseTheme falls back to color for unknown/missing values', () => {
  assert.equal(parseTheme([], undefined), COLOR_THEME);
  assert.equal(parseTheme(['--theme=garbage']), COLOR_THEME);
  assert.equal(parseTheme(['--theme']), COLOR_THEME);
  assert.equal(parseTheme([], 'garbage'), COLOR_THEME);
});

test('argv wins over the environment', () => {
  assert.equal(parseTheme(['--theme=white'], 'dark'), WHITE_THEME);
});

test('tileColor uses per-tile colours, mono themes collapse to fg', () => {
  assert.equal(tileColor(COLOR_THEME, 'cpu'), 'green');
  assert.equal(tileColor(WHITE_THEME, 'cpu'), 'black');
  assert.equal(tileColor(DARK_THEME, 'gpu'), 'white');
});

test('resolveColor maps slots on color theme, collapses on mono', () => {
  assert.equal(resolveColor(COLOR_THEME, 'crit'), 'red');
  assert.equal(resolveColor(WHITE_THEME, 'crit'), 'black');
  assert.equal(resolveColor(DARK_THEME, 'crit'), 'white');
  assert.equal(resolveColor(COLOR_THEME, undefined), undefined);
  assert.equal(resolveColor(WHITE_THEME, undefined), undefined);
});

test('every theme fills every slot with a terminal colour name', () => {
  for (const t of [COLOR_THEME, WHITE_THEME, DARK_THEME]) {
    for (const slot of COLOR_SLOTS) {
      assert.ok(isAnsiColor(slotColor(t, slot)), `${t.name}/${slot}`);
      assert.ok(ANSI_COLORS.includes(slotColor(t, slot)));
    }
    // fg/muted/accent and the tile slots stay in sync with the slot table
    assert.equal(t.fg, t.colors.fg);
    assert.equal(t.muted, t.colors.muted);
    assert.equal(t.accent, t.colors.accent);
    assert.equal(t.tileColors.cpu, t.colors.cpu);
  }
});

test('mono themes paint every slot with their foreground', () => {
  for (const t of [WHITE_THEME, DARK_THEME]) {
    for (const slot of COLOR_SLOTS) {
      if (slot === 'muted' || slot === 'accent') continue;
      assert.equal(slotColor(t, slot), t.fg);
    }
  }
});

test('every theme draws with block glyphs; mono themes keep classic marker/border', () => {
  for (const t of [WHITE_THEME, DARK_THEME]) {
    assert.equal(t.mono, true);
    assert.equal(t.glyphs, UNICODE_GLYPHS);
    assert.equal(t.marker, '> ');
    assert.equal(t.borderStyle, 'classic');
  }
  assert.equal(COLOR_THEME.glyphs.ramp, '▁▂▃▄▅▆▇█');
  assert.equal(COLOR_THEME.marker, '⬢ ');
});

test('modes carry terminal backgrounds: white paper, dark terminal, color default', () => {
  assert.equal(WHITE_THEME.bg, 'white');
  assert.equal(WHITE_THEME.fg, 'black');
  assert.equal(DARK_THEME.bg, 'black');
  assert.equal(DARK_THEME.fg, 'white');
  assert.equal(COLOR_THEME.bg, undefined);
});
