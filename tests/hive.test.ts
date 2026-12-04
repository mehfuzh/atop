import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packHive, hiveRowCapacity, hiveRowCount, hexHiveRows } from '../src/lib/hive.js';

test('rows interlock: even rows flush, odd rows indented', () => {
  const rows = packHive([1, 2, 3, 4, 5, 6, 7], 7);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].indent, 0);
  assert.equal(rows[1].indent, 1);
  assert.deepEqual(rows[0].nodes, [1, 2, 3, 4]);
  assert.deepEqual(rows[1].nodes, [5, 6, 7]);
});

test('capacity accounts for the odd-row indent', () => {
  assert.equal(hiveRowCapacity(7, 0), 4);
  assert.equal(hiveRowCapacity(7, 1), 3);
  assert.equal(hiveRowCapacity(1, 0), 1);
  assert.equal(hiveRowCapacity(0, 0), 0);
});

test('maxRows truncates without losing row shape', () => {
  const rows = packHive([1, 2, 3, 4, 5, 6, 7, 8, 9], 7, 2);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1].nodes, [5, 6, 7]);
});

test('rowCount matches packing', () => {
  assert.equal(hiveRowCount(7, 7), 2);
  assert.equal(hiveRowCount(0, 7), 0);
  assert.equal(hiveRowCount(100, 0), 0);
});

test('hexHiveRows builds a centred hexagon shape', () => {
  const nodes = Array.from({ length: 19 }, (_, i) => i);
  const rows = hexHiveRows(nodes, 20, 3); // 3+... rows: 1,2,3,2,1? rows=3 -> 1,2,3,2,1
  assert.deepEqual(rows.map((r) => r.nodes.length), [1, 2, 3, 2, 1]);
  // widest row centred
  const widest = rows[2];
  assert.equal(widest.indent, Math.floor((20 - (3 * 2 - 1)) / 2));
});

test('hexHiveRows stops when nodes run out', () => {
  const rows = hexHiveRows([1, 2, 3], 20, 3);
  assert.deepEqual(rows.map((r) => r.nodes.length), [1, 2]);
});
