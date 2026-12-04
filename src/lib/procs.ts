import type { Systeminformation as SI } from 'systeminformation';

export interface KillTarget {
  pid: number;
  name: string;
}

/** Case-insensitive filter over pid, name, command line and user; empty query = all. */
export function filterProcs(
  procs: SI.ProcessesProcessData[],
  query: string
): SI.ProcessesProcessData[] {
  const q = query.trim().toLowerCase();
  if (!q) return procs;
  return procs.filter(
    (p) =>
      String(p.pid).includes(q) ||
      p.name.toLowerCase().includes(q) ||
      (p.command ?? '').toLowerCase().includes(q) ||
      (p.user ?? '').toLowerCase().includes(q)
  );
}

/**
 * Row index of the cursor process within a (filtered) list.
 * Falls back to the first row when the pid is unset or no longer present;
 * -1 for an empty list.
 */
export function cursorIndex(
  procs: SI.ProcessesProcessData[],
  pid: number | null
): number {
  if (!procs.length) return -1;
  if (pid == null) return 0;
  const i = procs.findIndex((p) => p.pid === pid);
  return i === -1 ? 0 : i;
}

/**
 * Move the cursor by delta rows, clamped to the list; returns the pid to
 * track next (null for an empty list). Tracking by pid keeps the selection
 * on the same process when the list re-sorts between samples.
 */
export function stepCursor(
  procs: SI.ProcessesProcessData[],
  pid: number | null,
  delta: number
): number | null {
  if (!procs.length) return null;
  const i = cursorIndex(procs, pid);
  const next = Math.min(procs.length - 1, Math.max(0, i + delta));
  return procs[next].pid;
}

/** Send SIGTERM to a process; returns a human-readable result line. */
export function killProcess(pid: number): string {
  try {
    process.kill(pid, 'SIGTERM');
    return `sent SIGTERM to ${pid}`;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ESRCH') return `process ${pid} no longer exists`;
    if (code === 'EPERM') return `not allowed to kill ${pid}`;
    return `kill ${pid} failed: ${code ?? String(err)}`;
  }
}
