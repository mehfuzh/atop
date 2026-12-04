import React from 'react';
import { Text } from 'ink';
import type { Systeminformation as SI } from 'systeminformation';
import { Tile } from './Tile.js';
import { hiveBar, loadSlot } from '../lib/graph.js';
import { fmtBytes, fmtRate, padPct } from '../lib/format.js';
import { COLOR_THEME, resolveColor, type Theme } from '../lib/theme.js';

interface Props {
  width: number;
  height: number;
  disk: SI.FsSizeData | null;
  fsio: SI.FsStatsData | null;
  selected?: boolean;
  /** slot number shown in the title (Ctrl+N toggles the tile) */
  num?: number;
  theme?: Theme;
}

export function DiskTile({ width, height, disk, fsio, selected, num, theme = COLOR_THEME }: Props) {
  const inner = width - 4;
  const barW = Math.max(4, inner - 6);
  return (
    <Tile title={`Disk${disk ? ` · ${disk.mount}` : ''}`} id="disk" num={num} theme={theme} width={width} height={height} selected={selected}>
      {disk ? (
        <>
          <Text>
            <Text color={resolveColor(theme, loadSlot(disk.use))}>{hiveBar(disk.use, barW)}</Text> {padPct(disk.use)}%
          </Text>
          <Text wrap="truncate-end">
            {fmtBytes(disk.used)} / {fmtBytes(disk.size)} used
          </Text>
          <Text wrap="truncate-end">
            read <Text color={resolveColor(theme, 'rx')}>{fmtRate(fsio?.rx_sec ?? 0)}</Text>  write{' '}
            <Text color={resolveColor(theme, 'tx')}>{fmtRate(fsio?.wx_sec ?? 0)}</Text>
          </Text>
        </>
      ) : (
        <Text dimColor>no disk data</Text>
      )}
    </Tile>
  );
}
