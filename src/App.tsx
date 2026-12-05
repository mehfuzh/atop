import React, { useEffect, useState } from 'react';
import os from 'node:os';
import { Box, Text, useApp, useInput } from 'ink';
import { useStats, type History } from './hooks/useStats.js';
import { useTerminalSize } from './hooks/useTerminalSize.js';
import { CpuTile } from './components/CpuTile.js';
import { GpuTile } from './components/GpuTile.js';
import { MemTile } from './components/MemTile.js';
import { NetTile } from './components/NetTile.js';
import { DiskTile } from './components/DiskTile.js';
import { ProcTile } from './components/ProcTile.js';
import { AgentsTile } from './components/AgentsTile.js';
import { Splash } from './components/Splash.js';
import { useAgents } from './hooks/useAgents.js';
import type { AgentSession } from './lib/agents.js';
import { fmtUptime } from './lib/format.js';
import { DEFAULT_LAYOUT, moveTile, cycleSelection, toggleTile, type TileId, type TileState, type Dir } from './lib/layout.js';
import type { Meta, Sample } from './lib/stats.js';
import { COLOR_THEME, monoThemeFor, nextTheme, resolveColor, type Theme, type ThemeName } from './lib/theme.js';
import { detectBackground, type Background } from './lib/terminal.js';
import { loadSlot } from './lib/graph.js';
import { VERSION } from './lib/version.js';
import { cursorIndex, filterProcs, killProcess, stepCursor, type KillTarget } from './lib/procs.js';

export interface DashboardProps {
  sample: Sample;
  meta: Meta;
  hist: History;
  paused: boolean;
  columns: number;
  rows: number;
  /** slot -> tile assignment; defaults to the standard arrangement */
  layout?: TileId[];
  /** selected slot, or -1 for no selection highlight */
  selected?: number;
  /** tiles turned off (Ctrl+1..7) — removed entirely; neighbours take over the space */
  hidden?: TileId[];
  /** animation phase in radians (kept for compatibility; hives pulse with samples) */
  phase?: number;
  /** display mode (auto/color); the hive style applies in both */
  theme?: Theme;
  /** process filter query (f) */
  procFilter?: string;
  /** filter prompt is open */
  procFiltering?: boolean;
  /** highlighted process row, or -1 */
  procCursor?: number;
  /** process awaiting kill confirmation */
  killTarget?: KillTarget | null;
  /** last kill result line */
  procNotice?: string | null;
  /** agent sessions from OTLP telemetry (Agents tile) */
  agents?: AgentSession[];
  /** OTLP receiver port for the Agents setup hint */
  agentsPort?: number;
  /** OTLP receiver error, if it failed to start */
  agentsError?: string | null;
}

/** Pure layout: everything the dashboard draws, with no hooks or I/O. */
export function Dashboard({
  sample, meta, hist, paused, columns, rows,
  layout = DEFAULT_LAYOUT, selected = -1, hidden = [], phase = 0, theme = COLOR_THEME,
  procFilter = '', procFiltering = false, procCursor = -1, killTarget = null, procNotice = null,
  agents = [], agentsPort = 4318, agentsError = null,
}: DashboardProps) {
  const leftW = Math.floor(columns * 0.62);
  const rightW = columns - leftW;
  const topH = Math.max(12, Math.floor(rows * 0.44));
  const midH = Math.max(9, Math.floor(rows * 0.24));
  const procH = Math.max(6, rows - topH - midH - 2);
  const gpuH = Math.max(6, Math.floor(topH * 0.45));
  const clock = new Date().toLocaleTimeString();

  // New Relic-style cluster health roll-up: every monitored unit is a node.
  const loads: number[] = [
    ...sample.cpu.cpus.map((c) => c.load),
    (sample.mem.total - sample.mem.available) / sample.mem.total * 100,
  ];
  if (sample.gpu.util != null) loads.push(sample.gpu.util);
  if (sample.disk) loads.push(sample.disk.use);
  const healthy = loads.filter((l) => l < 60).length;
  const warning = loads.filter((l) => l >= 60 && l < 85).length;
  const critical = loads.filter((l) => l >= 85).length;

  // turned-off tiles vanish entirely; their space goes to the neighbours
  const off = (slot: number) => hidden.includes(layout[slot]);
  const leftOff = off(0);
  const rightOff = off(1) && off(2);
  const rightColW = leftOff ? columns : rightW;
  const lowerLeftOff = off(3) && off(5);
  const lowerRightOff = off(4) && off(6);
  const lowerLeftW = lowerRightOff ? columns : leftW;
  const lowerRightW = lowerLeftOff ? columns : rightW;

  const tile = (slot: number, width: number, height: number) => {
    const isSelected = slot === selected;
    const id = layout[slot];
    if (hidden.includes(id)) return null;
    switch (id) {
      case 'cpu':
        return <CpuTile width={width} height={height} brand={meta.cpuBrand} load={sample.cpu} history={hist.cpu} selected={isSelected} num={slot + 1} phase={phase} theme={theme} />;
      case 'gpu':
        return <GpuTile width={width} height={height} gpu={sample.gpu} history={hist.gpu} selected={isSelected} num={slot + 1} phase={phase} theme={theme} />;
      case 'mem':
        return <MemTile width={width} height={height} mem={sample.mem} selected={isSelected} num={slot + 1} theme={theme} />;
      case 'net':
        return <NetTile width={width} height={height} net={sample.net} netAll={sample.netAll} rxHist={hist.rx} txHist={hist.tx} selected={isSelected} num={slot + 1} phase={phase} theme={theme} />;
      case 'disk':
        return <DiskTile width={width} height={height} disk={sample.disk} fsio={sample.fsio} selected={isSelected} num={slot + 1} theme={theme} />;
      case 'proc':
        return <ProcTile width={width} height={height} procs={sample.procs} selected={isSelected} num={slot + 1} theme={theme} filter={procFilter} filtering={procFiltering} cursor={procCursor} killTarget={killTarget} notice={procNotice} />;
      case 'agents':
        return <AgentsTile width={width} height={height} sessions={agents} port={agentsPort} error={agentsError} selected={isSelected} num={slot + 1} theme={theme} />;
    }
  };

  return (
    <Box flexDirection="column" width={columns} height={rows}>
      <Box height={1} justifyContent="space-between" paddingX={1}>
          <Text bold color={resolveColor(theme, 'brand')}>
            {`hivemon v${VERSION}`}
          </Text>
      <Text wrap="truncate-end">
        <Text color={resolveColor(theme, 'ok')}>⬢ {healthy}</Text>
        <Text dimColor> healthy  </Text>
        <Text color={resolveColor(theme, 'warn')}>⬢ {warning}</Text>
        <Text dimColor> warning  </Text>
        <Text color={resolveColor(theme, 'crit')}>⬢ {critical}</Text>
        <Text dimColor> critical · {os.hostname()} · up {fmtUptime(os.uptime())}</Text>
        </Text>
        <Text color={paused ? resolveColor(theme, 'warn') : undefined}>
          {paused ? '⏸ PAUSED · ' : ''}{clock}
        </Text>
      </Box>

      <Box height={topH}>
        {!leftOff && tile(0, rightOff ? columns : leftW, topH)}
        {!rightOff && (
          <Box flexDirection="column" width={rightColW}>
            {!off(1) && tile(1, rightColW, off(2) ? topH : gpuH)}
            {!off(2) && tile(2, rightColW, off(1) ? topH : topH - gpuH)}
          </Box>
        )}
      </Box>

      {/* mid + bottom as two columns: a hidden tile's height flows to its
          column partner (hide 4 → Network below grows into its room) */}
      <Box height={midH + procH}>
        {!lowerLeftOff && (
          <Box flexDirection="column" width={lowerLeftW}>
            {!off(3) && tile(3, lowerLeftW, midH + (off(5) ? procH : 0))}
            {!off(5) && tile(5, lowerLeftW, procH + (off(3) ? midH : 0))}
          </Box>
        )}
        {!lowerRightOff && (
          <Box flexDirection="column" width={lowerRightW}>
            {!off(4) && tile(4, lowerRightW, midH + (off(6) ? procH : 0))}
            {!off(6) && tile(6, lowerRightW, procH + (off(4) ? midH : 0))}
          </Box>
        )}
      </Box>

      <Box height={1} paddingX={1}>
        <Text dimColor wrap="truncate-end">q quit · space pause · t theme ({theme.label}) · tab select · ←↑↓→ move · ctrl+1-7 tile on/off · f filter · k kill · ⬢ node hive</Text>
      </Box>
    </Box>
  );
}

export interface AppProps {
  /** display mode chosen on the command line / from HIVEMON_THEME */
  mode?: ThemeName;
  /** detected terminal background; auto mode adapts its slots to it */
  background?: Background;
}

export function App({ mode = 'auto', background = 'dark' }: AppProps) {
  const { exit } = useApp();
  const { sample, meta, hist, paused, setPaused } = useStats(1000);
  const { sessions: agents, port: agentsPort, error: agentsError } = useAgents(paused);
  const { columns, rows } = useTerminalSize();
  const [tiles, setTiles] = useState<TileState>({ layout: DEFAULT_LAYOUT, sel: 0 });
  const [themeName, setThemeName] = useState<ThemeName>(mode);
  const [bg, setBg] = useState<Background>(background);
  const [procFilter, setProcFilter] = useState('');
  const [filtering, setFiltering] = useState(false);
  /** pid of the picked process — survives the list re-sorting each sample */
  const [procPid, setProcPid] = useState<number | null>(null);
  const [killTarget, setKillTarget] = useState<KillTarget | null>(null);
  const [procNotice, setProcNotice] = useState<string | null>(null);
  /** startup splash: HiveMon banner + ASCII cat, dismissed after a beat or on any key */
  const [splash, setSplash] = useState(true);

  useEffect(() => {
    const id = setTimeout(() => setSplash(false), 1200);
    return () => clearTimeout(id);
  }, []);

  // kill result lines fade after a few seconds
  useEffect(() => {
    if (!procNotice) return;
    const id = setTimeout(() => setProcNotice(null), 4000);
    return () => clearTimeout(id);
  }, [procNotice]);
  // Neither mode paints a background: the terminal keeps its own colour
  // (sepia, white, dark, …). Auto is monochrome — black/white/gray slots
  // matched to that background; color keeps the btop-like hues.
  const theme: Theme = themeName === 'auto'
    ? monoThemeFor(bg)
    : COLOR_THEME;

  useInput((input, key) => {
    // any key skips the startup splash
    if (splash) setSplash(false);
    // ↑/↓ walk the filtered list by pid, so the pick survives re-sorts
    const moveCursor = (delta: number) => {
      const list = sample ? filterProcs(sample.procs, procFilter) : [];
      setProcPid(stepCursor(list, procPid, delta));
    };
    // filter prompt: type to filter, ↑/↓ navigate, Enter keeps it, Esc clears it
    if (filtering) {
      if (key.escape) { setProcFilter(''); setFiltering(false); }
      else if (key.return) setFiltering(false);
      else if (key.upArrow || key.downArrow) moveCursor(key.upArrow ? -1 : 1);
      else if (key.backspace || key.delete) setProcFilter((f) => f.slice(0, -1));
      else if (input && !key.ctrl && !key.meta) setProcFilter((f) => f + input);
      return;
    }
    // kill confirmation: y/Enter sends SIGTERM, anything else cancels
    if (killTarget) {
      if (input === 'y' || key.return) {
        setProcNotice(killProcess(killTarget.pid));
        setKillTarget(null);
      } else if (input === 'n' || key.escape || input === 'q') {
        setKillTarget(null);
      }
      return;
    }
    if (input === 'q' || key.escape) exit();
    if (input === ' ') setPaused((p) => !p);
    if (input === 't') setThemeName((n) => nextTheme(n));
    if (input === 'a') void detectBackground().then((b) => { setBg(b); setThemeName('auto'); });
    // Ctrl+1..7 toggles the tile in that slot. Most terminals send Ctrl+digit
    // as the plain digit, so bare 1..7 works too (the filter prompt above
    // still takes digits as text).
    if (!key.meta && /^[1-7]$/.test(input)) {
      setTiles((t) => toggleTile(t, Number(input) - 1));
      return;
    }
    if (input === 'f') {
      setFiltering(true);
      // filtering needs the Processes tile visible — turn it back on if off
      setTiles((t) => {
        const slot = t.layout.indexOf('proc');
        const next = t.hidden?.includes('proc') ? toggleTile(t, slot) : t;
        return { ...next, sel: slot };
      });
      return;
    }
    const procSelected = tiles.layout[tiles.sel] === 'proc';
    const filtered = sample ? filterProcs(sample.procs, procFilter) : [];
    const cursor = cursorIndex(filtered, procPid);
    if (input === 'k' && procSelected && filtered[cursor]) {
      const p = filtered[cursor];
      setKillTarget({ pid: p.pid, name: p.name });
      return;
    }
    // with the Processes tile selected, ↑/↓ walk the list instead of moving tiles
    if (procSelected && (key.upArrow || key.downArrow)) {
      moveCursor(key.upArrow ? -1 : 1);
      return;
    }
    if (key.tab) setTiles((t) => cycleSelection(t, key.shift));
    const dir: Dir | null = key.upArrow ? 'up'
      : key.downArrow ? 'down'
      : key.leftArrow ? 'left'
      : key.rightArrow ? 'right'
      : null;
    if (dir) setTiles((t) => moveTile(t, dir));
  });

  if (splash) return <Splash theme={theme} />;

  if (columns < 80 || rows < 24) {
    return <Text color={resolveColor(theme, 'crit')}>hivemon needs a terminal of at least 80×24 (got {columns}×{rows})</Text>;
  }
  if (!sample || !meta) {
    return <Text color={resolveColor(theme, 'rx')}>hivemon: collecting stats…</Text>;
  }

  const filteredProcs = filterProcs(sample.procs, procFilter);
  const cursor = cursorIndex(filteredProcs, procPid);

  return (
    <Dashboard
      sample={sample}
      meta={meta}
      hist={hist}
      paused={paused}
      columns={columns}
      rows={rows}
      layout={tiles.layout}
      selected={tiles.sel}
        hidden={tiles.hidden}
      theme={theme}
      procFilter={procFilter}
      procFiltering={filtering}
      procCursor={cursor}
      killTarget={killTarget}
      procNotice={procNotice}
      agents={agents}
      agentsPort={agentsPort}
      agentsError={agentsError}
    />
  );
}

export default App;
