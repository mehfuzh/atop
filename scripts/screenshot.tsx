import React from 'react';
import { Writable, PassThrough } from 'node:stream';
import { mkdirSync, writeFileSync } from 'node:fs';
import { render } from 'ink';
import { Dashboard } from '../src/App.js';
import { getMeta, collect, type Sample } from '../src/lib/stats.js';
import type { AgentSession } from '../src/lib/agents.js';
import type { History } from '../src/hooks/useStats.js';
import { COLOR_THEME, colorThemeFor, monoThemeFor } from '../src/lib/theme.js';
import { ansiToSvg } from './ansi-svg.js';

const COLS = 110;
const ROWS = 34;
const SAMPLES = 48;

// --sepia shoots the light/sepia look (auto mono by default, --color for hues)
const args = process.argv.slice(2);
const sepia = args.includes('--sepia');
const colorMode = args.includes('--color') || args.includes('--theme=color');
const theme = sepia ? (colorMode ? colorThemeFor('light') : monoThemeFor('light')) : COLOR_THEME;
const OUT = sepia ? 'docs/screenshot-sepia.svg' : 'docs/screenshot.svg';

class Capture extends Writable {
  frames: string[] = [];
  columns = COLS;
  rows = ROWS;
  isTTY = true;
  override _write(chunk: unknown, _enc: unknown, cb: () => void) {
    this.frames.push(String(chunk));
    cb();
  }
}

/** Ink also emits control-only frames (e.g. cursor hide/show) — skip those. */
const hasVisibleText = (frame: string): boolean =>
  frame.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').trim().length > 0;

async function main() {
  const meta = await getMeta();
  const hist: History = { cpu: [], gpu: [], rx: [], tx: [] };
  let sample: Sample | null = null;

  process.stderr.write(`collecting ${SAMPLES} samples…\n`);
  for (let i = 0; i < SAMPLES; i++) {
    sample = await collect(meta);
    hist.cpu.push(sample.cpu.currentLoad);
    if (sample.gpu.util != null) hist.gpu.push(sample.gpu.util);
    hist.rx.push(sample.net?.rx_sec ?? 0);
    hist.tx.push(sample.net?.tx_sec ?? 0);
  }

  // representative agent sessions so the Agents tile shows its hive and
  // hex-marker rows instead of the empty-state telemetry hint
  const now = Date.now();
  const agents: AgentSession[] = [
    {
      id: 'f3a9c2d1-84be', kind: 'claude', model: 'claude-sonnet-4-5-20250929',
      state: 'working', tokens: 482_300, cost: 1.84, cwd: process.cwd(),
      startedAt: now - 42 * 60_000, lastActivityAt: now - 2_000, lastEvent: 'tool_result',
      commits: 2, prs: 1,
    },
    {
      id: '9d07e5b2-1c4a', kind: 'docent', model: 'claude-opus-4-5',
      state: 'idle', tokens: 96_100, cost: 0.62, cwd: process.cwd(),
      startedAt: now - 65 * 60_000, lastActivityAt: now - 90_000, lastEvent: 'api_request',
      commits: 0, prs: 0,
    },
  ];

  const stdout = new Capture();
  const stdin = new PassThrough() as PassThrough & { isTTY: boolean; setRawMode: () => void };
  stdin.isTTY = false;
  stdin.setRawMode = () => {};

  const app = render(
    <Dashboard sample={sample!} meta={meta} hist={hist} paused={false} columns={COLS} rows={ROWS} theme={theme} agents={agents} />,
    // debug: write each full frame verbatim, no cursor/erase sequences
    { stdout: stdout as never, stdin: stdin as never, debug: true, exitOnCtrlC: false, patchConsole: false }
  );
  await new Promise((r) => setTimeout(r, 500));
  const frame = ([...stdout.frames].reverse().find(hasVisibleText) ?? '').replace(/\n$/, '');
  app.unmount();

  if (!frame) throw new Error('no frame captured');
  mkdirSync('docs', { recursive: true });
  writeFileSync(OUT, ansiToSvg(frame, { columns: COLS, rows: ROWS, title: 'hivemon', surface: sepia ? 'sepia' : 'dark' }));
  process.stderr.write(`wrote ${OUT}\n`);
}

void main();
