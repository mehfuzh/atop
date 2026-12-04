import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Systeminformation as SI } from 'systeminformation';
import { cursorIndex, filterProcs, killProcess, stepCursor } from '../src/lib/procs.js';

const proc = (pid: number, name: string, user = 'slp'): SI.ProcessesProcessData =>
  ({ pid, name, user, cpu: 0, mem: 0 } as SI.ProcessesProcessData);

const procs = [proc(1, 'systemd', 'root'), proc(42, 'node'), proc(100, 'Firefox', 'alice')];

test('filterProcs returns everything for an empty or blank query', () => {
  assert.equal(filterProcs(procs, '').length, 3);
  assert.equal(filterProcs(procs, '   ').length, 3);
});

test('filterProcs matches name case-insensitively', () => {
  assert.deepEqual(filterProcs(procs, 'fire').map((p) => p.pid), [100]);
  assert.deepEqual(filterProcs(procs, 'NODE').map((p) => p.pid), [42]);
});

test('filterProcs matches pid and user', () => {
  assert.deepEqual(filterProcs(procs, '42').map((p) => p.pid), [42]);
  assert.deepEqual(filterProcs(procs, 'root').map((p) => p.pid), [1]);
});

test('filterProcs matches the command line', () => {
  const withCmd = [
    { ...proc(7, 'node'), command: 'node /home/slp/app/server.js --port 3000' },
    procs[1], // no command field — must not throw
  ];
  assert.deepEqual(filterProcs(withCmd, 'server.js').map((p) => p.pid), [7]);
  assert.deepEqual(filterProcs(withCmd, '--PORT').map((p) => p.pid), [7]);
});

test('filterProcs with no match returns an empty list', () => {
  assert.deepEqual(filterProcs(procs, 'nope'), []);
});

test('cursorIndex defaults to the first row and falls back when the pid is gone', () => {
  assert.equal(cursorIndex(procs, null), 0);
  assert.equal(cursorIndex(procs, 100), 2);
  assert.equal(cursorIndex(procs, 999), 0);
  assert.equal(cursorIndex([], 1), -1);
});

test('stepCursor moves by rows, clamps at the ends, returns pids', () => {
  assert.equal(stepCursor(procs, null, 1), 42);
  assert.equal(stepCursor(procs, 42, 1), 100);
  assert.equal(stepCursor(procs, 100, 1), 100);
  assert.equal(stepCursor(procs, 1, -1), 1);
  assert.equal(stepCursor([], null, 1), null);
});

test('stepCursor keeps the same process when the list re-sorts', () => {
  const resorted = [procs[2], procs[0], procs[1]]; // Firefox now on top
  assert.equal(cursorIndex(resorted, 42), 2); // still finds node
  assert.equal(stepCursor(resorted, 42, -1), 1); // moves relative to node's new row
});

test('killProcess reports a missing process instead of throwing', () => {
  // PID 2^22 is above the default pid_max on Linux; kill() yields ESRCH.
  const msg = killProcess(4194304);
  assert.match(msg, /no longer exists|failed|not allowed/);
});
