import React, { useState } from 'react';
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
import { fmtUptime } from './lib/format.js';
import { DEFAULT_LAYOUT, moveTile, cycleSelection, type TileId, type TileState, type Dir } from './lib/layout.js';
import type { Meta, Sample } from './lib/stats.js';
import { COLOR_THEME, getTheme, nextTheme, resolveColor, themeForBackground, type Theme, type ThemeName } from './lib/theme.js';
import { detectBackground } from './lib/terminal.js';
import { loadSlot } from './lib/graph.js';
import { VERSION } from './lib/version.js';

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
  /** animation phase in radians (kept for compatibility; hives pulse with samples) */
  phase?: number;
  /** display mode (white/dark/color); the hive style applies in all of them */
  theme?: Theme;
}

/** Pure layout: everything the dashboard draws, with no hooks or I/O. */
export function Dashboard({
  sample, meta, hist, paused, columns, rows,
  layout = DEFAULT_LAYOUT, selected = -1, phase = 0, theme = COLOR_THEME,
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

  const tile = (slot: number, width: number, height: number) => {
    const isSelected = slot === selected;
    switch (layout[slot]) {
      case 'cpu':
        return <CpuTile width={width} height={height} brand={meta.cpuBrand} load={sample.cpu} history={hist.cpu} selected={isSelected} phase={phase} theme={theme} />;
      case 'gpu':
        return <GpuTile width={width} height={height} gpu={sample.gpu} history={hist.gpu} selected={isSelected} phase={phase} theme={theme} />;
      case 'mem':
        return <MemTile width={width} height={height} mem={sample.mem} selected={isSelected} theme={theme} />;
      case 'net':
        return <NetTile width={width} height={height} net={sample.net} netAll={sample.netAll} rxHist={hist.rx} txHist={hist.tx} selected={isSelected} phase={phase} theme={theme} />;
      case 'disk':
        return <DiskTile width={width} height={height} disk={sample.disk} fsio={sample.fsio} selected={isSelected} theme={theme} />;
      case 'proc':
        return <ProcTile width={width} height={height} procs={sample.procs} selected={isSelected} theme={theme} />;
    }
  };

  return (
    <Box flexDirection="column" width={columns} height={rows}>
      {theme.bg && (
        // Ink's Box has no backgroundColor — paint the mode's background as a
        // layer of space-filled Text rows behind the dashboard content.
        <Box position="absolute" flexDirection="column" width={columns} height={rows}>
          {Array.from({ length: rows }, (_, i) => (
            <Text key={i} backgroundColor={theme.bg}>{' '.repeat(columns)}</Text>
          ))}
        </Box>
      )}
      <Box height={1} justifyContent="space-between" paddingX={1}>
          <Text bold color={resolveColor(theme, 'brand')}>
            {`qtop v${VERSION}`}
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
        {tile(0, leftW, topH)}
        <Box flexDirection="column" width={rightW}>
          {tile(1, rightW, gpuH)}
          {tile(2, rightW, topH - gpuH)}
        </Box>
      </Box>

      <Box height={midH}>
        {tile(3, leftW, midH)}
        {tile(4, rightW, midH)}
      </Box>

      {tile(5, columns, procH)}

      <Box height={1} paddingX={1}>
        <Text dimColor>q quit · space pause · t theme ({theme.label}) · tab select · ←↑↓→ move · ⬢ node hive</Text>
      </Box>
    </Box>
  );
}

export interface AppProps {
  /** theme chosen on the command line / from QTOP_THEME */
  initialTheme?: Theme;
}

export function App({ initialTheme = COLOR_THEME }: AppProps) {
  const { exit } = useApp();
  const { sample, meta, hist, paused, setPaused } = useStats(1000);
  const { columns, rows } = useTerminalSize();
  const [tiles, setTiles] = useState<TileState>({ layout: DEFAULT_LAYOUT, sel: 0 });
  const [themeName, setThemeName] = useState<ThemeName>(initialTheme.name);
  const theme = getTheme(themeName);

  useInput((input, key) => {
    if (input === 'q' || key.escape) exit();
    if (input === ' ') setPaused((p) => !p);
    if (input === 't') setThemeName((n) => nextTheme(n));
    if (input === 'a') void detectBackground().then((bg) => setThemeName(themeForBackground(bg).name));
    if (key.tab) setTiles((t) => cycleSelection(t, key.shift));
    const dir: Dir | null = key.upArrow ? 'up'
      : key.downArrow ? 'down'
      : key.leftArrow ? 'left'
      : key.rightArrow ? 'right'
      : null;
    if (dir) setTiles((t) => moveTile(t, dir));
  });

  if (columns < 80 || rows < 24) {
    return <Text color={resolveColor(theme, 'crit')} backgroundColor={theme.bg}>qtop needs a terminal of at least 80×24 (got {columns}×{rows})</Text>;
  }
  if (!sample || !meta) {
    return <Text color={resolveColor(theme, 'rx')} backgroundColor={theme.bg}>qtop: collecting stats…</Text>;
  }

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
      theme={theme}
    />
  );
}

export default App;
