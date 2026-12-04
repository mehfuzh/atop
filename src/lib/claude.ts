/**
 * Live status for claude sessions, from Claude Code's own JSONL transcripts.
 *
 * Claude Code appends every session to
 * ~/.claude/projects/<munged-cwd>/<session-id>.jsonl as it streams:
 * `user` entries are prompts/tool results, `assistant` entries wrap the raw
 * API message (model, stop_reason, usage tokens). No telemetry needed —
 * we tail the transcript of each discovered claude process into its `pid:`
 * row. Parsing is pure; the I/O helpers are small and best-effort.
 */
import { execFile } from 'node:child_process';
import { readFile, readdir, readlink, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { IDLE_AFTER_MS, type AgentSession, type AgentState } from './agents.js';

const execFileAsync = promisify(execFile);

export interface ClaudeSnapshot {
  state: AgentState;
  tokens: number;
  cost: number;
  model: string | null;
  lastEvent: string | null;
  /** timestamp of the last transcript entry (ms), for staleness */
  lastActivityAt: number;
}

const num = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;

/** Fold a transcript into one row snapshot. A turn that ended (`end_turn`)
 *  or a long-quiet file is idle; a prompt, tool result or mid-turn assistant
 *  entry within the idle window is working. Tokens sum every usage block
 *  (cache included); cost only when the file carries costUSD. */
export function parseTranscript(text: string, nowMs = Date.now()): ClaudeSnapshot | null {
  let tokens = 0;
  let cost = 0;
  let model: string | null = null;
  let lastTs = 0;
  let last: 'prompt' | 'tool_result' | 'tool_use' | 'streaming' | 'turn_end' | null = null;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let e: Record<string, any>;
    try { e = JSON.parse(line); } catch { continue; }
    if (!e || typeof e !== 'object') continue;
    const ts = Date.parse(e.timestamp ?? '');
    if (Number.isFinite(ts)) lastTs = Math.max(lastTs, ts);
    if (e.type === 'user') {
      const c = e.message?.content;
      const toolResult = Array.isArray(c) && c.some((b: any) => b?.type === 'tool_result');
      last = toolResult ? 'tool_result' : 'prompt';
    } else if (e.type === 'assistant') {
      const m = e.message ?? {};
      if (typeof m.model === 'string') model = m.model;
      const u = m.usage ?? {};
      tokens += num(u.input_tokens) + num(u.output_tokens)
        + num(u.cache_creation_input_tokens) + num(u.cache_read_input_tokens);
      cost += num(e.costUSD);
      const sr = m.stop_reason;
      last = sr === 'end_turn' || sr === 'stop_sequence' ? 'turn_end'
        : sr === 'tool_use' ? 'tool_use' : 'streaming';
    }
  }
  if (!last) return null;
  const busy = last !== 'turn_end' && nowMs - lastTs <= IDLE_AFTER_MS;
  return {
    state: busy ? 'working' : 'idle',
    tokens,
    cost,
    model,
    lastEvent: busy ? (last === 'prompt' ? 'user_prompt' : last) : null,
    lastActivityAt: lastTs,
  };
}

/** Claude's projects dir (honours CLAUDE_CONFIG_DIR like claude itself). */
export const projectsDir = (env: NodeJS.ProcessEnv = process.env): string =>
  path.join(env.CLAUDE_CONFIG_DIR || path.join(homedir(), '.claude'), 'projects');

/** Project-dir names claude uses for a cwd: slashes → dashes (older) or
 *  every non-alphanumeric → dashes (newer). Try both. */
export const mungedDirs = (cwd: string): string[] =>
  [...new Set([cwd.replace(/\//g, '-'), cwd.replace(/[^a-zA-Z0-9]/g, '-')])];

/** Working directory of a live process: lsof on macOS, /proc on Linux. */
export async function processCwd(pid: number): Promise<string | null> {
  try {
    if (process.platform === 'darwin') {
      const { stdout } = await execFileAsync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn']);
      const line = stdout.split('\n').find((l) => l.startsWith('n'));
      return line ? line.slice(1) : null;
    }
    return await readlink(`/proc/${pid}/cwd`);
  } catch {
    return null;
  }
}

/** Newest .jsonl transcript in the project dirs for this cwd, or null. */
export async function findTranscript(cwd: string, dir = projectsDir()): Promise<string | null> {
  let best: { file: string; mtimeMs: number } | null = null;
  for (const name of mungedDirs(cwd)) {
    let entries: string[];
    try { entries = await readdir(path.join(dir, name)); } catch { continue; }
    for (const f of entries) {
      if (!f.endsWith('.jsonl')) continue;
      const file = path.join(dir, name, f);
      try {
        const st = await stat(file);
        if (!best || st.mtimeMs > best.mtimeMs) best = { file, mtimeMs: st.mtimeMs };
      } catch { /* raced away */ }
    }
  }
  return best?.file ?? null;
}

export interface TranscriptCacheEntry {
  file: string;
  mtimeMs: number;
  size: number;
  snapshot: ClaudeSnapshot;
}

/** Snapshot for one claude process, re-parsing only when its transcript
 *  changed. Unreadable cwd/file → null (row keeps discovery state). */
export async function fetchClaudeSnapshot(
  pid: number,
  cache: Map<number, TranscriptCacheEntry>,
  nowMs = Date.now()
): Promise<ClaudeSnapshot | null> {
  const cwd = await processCwd(pid);
  if (!cwd) return null;
  const file = await findTranscript(cwd);
  if (!file) return null;
  const st = await stat(file).catch(() => null);
  if (!st) return null;
  const hit = cache.get(pid);
  let snapshot: ClaudeSnapshot;
  if (hit && hit.file === file && hit.mtimeMs === st.mtimeMs && hit.size === st.size) {
    snapshot = hit.snapshot;
  } else {
    const parsed = parseTranscript(await readFile(file, 'utf8'), nowMs);
    if (!parsed) return null;
    snapshot = parsed;
    cache.set(pid, { file, mtimeMs: st.mtimeMs, size: st.size, snapshot });
  }
  // a cached "working" goes stale between writes, same rule as telemetry
  if (snapshot.state === 'working' && nowMs - snapshot.lastActivityAt > IDLE_AFTER_MS) {
    return { ...snapshot, state: 'idle', lastEvent: null };
  }
  return snapshot;
}

/** Apply a transcript snapshot to the process-discovered row for this pid.
 *  Telemetry rows and other kinds are never touched. */
export function applyClaudeSnapshot(
  sessions: Map<string, AgentSession>,
  pid: number,
  snap: ClaudeSnapshot,
  nowMs = Date.now()
): void {
  const s = sessions.get(`pid:${pid}`);
  if (!s || s.kind !== 'claude') return;
  s.state = snap.state;
  s.tokens = snap.tokens;
  s.cost = snap.cost;
  if (snap.model) s.model = snap.model;
  s.lastEvent = snap.lastEvent;
  s.lastActivityAt = nowMs;
}
