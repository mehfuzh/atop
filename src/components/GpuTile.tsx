import React from 'react';
import { Text } from 'ink';
import type { GpuStats } from '../lib/stats.js';
import { Tile } from './Tile.js';
import { Hive, type HiveNode } from './Hive.js';
import { loadSlot } from '../lib/graph.js';
import { fmtBytes, padPct } from '../lib/format.js';
import { COLOR_THEME, resolveColor, type Theme } from '../lib/theme.js';

interface Props {
  width: number;
  height: number;
  gpu: GpuStats;
  history: number[];
  selected?: boolean;
  /** slot number shown in the title (Ctrl+N toggles the tile) */
  num?: number;
  /** animation phase in radians; advance it to move the wave */
  phase?: number;
  theme?: Theme;
}

export function GpuTile({ width, height, gpu, selected, num, theme = COLOR_THEME }: Props) {
  const inner = width - 4;
  const cells = Math.max(4, Math.min(20, inner));
  const filled = gpu.util != null ? Math.round((gpu.util / 100) * cells) : 0;
  const nodes: HiveNode[] = Array.from({ length: cells }, (_, i) => ({
    key: `g${i}`,
    load: i < filled ? gpu.util : 0,
  }));
  return (
    <Tile title="GPU" id="gpu" num={num} theme={theme} width={width} height={height} selected={selected}>
      <Text wrap="truncate-end">
        {gpu.util != null && (
          <Text color={resolveColor(theme, loadSlot(gpu.util))} bold>{padPct(gpu.util)}% </Text>
        )}
        {gpu.name}
      </Text>
      {gpu.util != null ? (
        <Hive nodes={nodes} width={inner} maxRows={Math.max(1, height - 4)} theme={theme} />
      ) : (
        <Text dimColor>utilization unavailable</Text>
      )}
      {gpu.vramTotal != null && gpu.vramUsed != null && (
        <Text wrap="truncate-end">
          VRAM {fmtBytes(gpu.vramUsed)} / {fmtBytes(gpu.vramTotal)}
        </Text>
      )}
    </Tile>
  );
}
