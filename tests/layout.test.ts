import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LAYOUT, SLOT_COUNT, moveTile, cycleSelection, toggleTile, type TileState } from '../src/lib/layout.js';

const initial = (): TileState => ({ layout: [...DEFAULT_LAYOUT], sel: 0 });

test('default layout fills all seven slots, Agents first', () => {
  assert.equal(DEFAULT_LAYOUT.length, SLOT_COUNT);
  assert.deepEqual(DEFAULT_LAYOUT, ['agents', 'gpu', 'mem', 'cpu', 'disk', 'proc', 'net']);
});

test('move right swaps Agents with GPU and selection follows', () => {
  const s = moveTile(initial(), 'right');
  assert.equal(s.layout[0], 'gpu');
  assert.equal(s.layout[1], 'agents');
  assert.equal(s.sel, 1);
});

test('move down from top-left swaps with mid-left', () => {
  const s = moveTile(initial(), 'down');
  assert.equal(s.layout[0], 'cpu');
  assert.equal(s.layout[3], 'agents');
  assert.equal(s.sel, 3);
});

test('moves at the grid edge are no-ops', () => {
  const s = initial();
  assert.equal(moveTile(s, 'up'), s);
  assert.equal(moveTile(s, 'left'), s);
  assert.equal(moveTile({ layout: [...DEFAULT_LAYOUT], sel: 5 }, 'down').layout[5], 'proc');
});

test('moving out and back restores the original arrangement', () => {
  const s = moveTile(moveTile(initial(), 'right'), 'left');
  assert.deepEqual(s.layout, DEFAULT_LAYOUT);
  assert.equal(s.sel, 0);
});

test('move does not mutate the input state', () => {
  const s = initial();
  moveTile(s, 'down');
  assert.deepEqual(s.layout, DEFAULT_LAYOUT);
  assert.equal(s.sel, 0);
});

test('up/down chain through the right column', () => {
  // gpu(1) -> down -> mem slot(2) -> down -> disk slot(4) -> down -> net slot(6) -> up -> back to 4
  let s = moveTile({ layout: [...DEFAULT_LAYOUT], sel: 1 }, 'down');
  assert.equal(s.sel, 2);
  s = moveTile(s, 'down');
  assert.equal(s.sel, 4);
  s = moveTile(s, 'down');
  assert.equal(s.sel, 6);
  s = moveTile(s, 'up');
  assert.equal(s.sel, 4);
});

test('the split bottom row swaps left/right between proc and net', () => {
  let s = moveTile({ layout: [...DEFAULT_LAYOUT], sel: 5 }, 'right');
  assert.equal(s.sel, 6);
  assert.equal(s.layout[6], 'proc');
  assert.equal(s.layout[5], 'net');
  s = moveTile(s, 'left');
  assert.deepEqual(s.layout, DEFAULT_LAYOUT);
  assert.equal(s.sel, 5);
});

test('cycleSelection wraps forwards and backwards', () => {
  let s = initial();
  for (let i = 0; i < SLOT_COUNT; i++) s = cycleSelection(s);
  assert.equal(s.sel, 0);
  assert.equal(cycleSelection(initial(), true).sel, SLOT_COUNT - 1);
});

test('toggleTile hides and shows the tile in a slot', () => {
  let s = toggleTile(initial(), 1); // Ctrl+2 -> gpu off
  assert.deepEqual(s.hidden, ['gpu']);
  assert.deepEqual(s.layout, DEFAULT_LAYOUT); // slot is kept
  s = toggleTile(s, 1);
  assert.deepEqual(s.hidden, []);
});

test('hidden follows the tile when it moves, and moving preserves hidden', () => {
  let s = toggleTile(initial(), 0); // agents off
  s = moveTile(s, 'right'); // agents now in slot 1
  assert.deepEqual(s.hidden, ['agents']);
  s = toggleTile(s, 1); // Ctrl+2 turns the (moved) agents back on
  assert.deepEqual(s.hidden, []);
});

test('toggleTile ignores out-of-range slots and does not mutate', () => {
  const s = initial();
  assert.equal(toggleTile(s, 7), s);
  assert.equal(toggleTile(s, -1), s);
  toggleTile(s, 0);
  assert.equal(s.hidden, undefined);
});
