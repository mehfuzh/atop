import React from 'react';
import { Text } from 'ink';
import type { Systeminformation as SI } from 'systeminformation';
import { Tile } from './Tile.js';
import { cpuSlot, HIVE_FULL } from '../lib/graph.js';
import { COLOR_THEME, resolveColor, type Theme } from '../lib/theme.js';
import { filterProcs, type KillTarget } from '../lib/procs.js';

interface Props {
  width: number;
  height: number;
  procs: SI.ProcessesProcessData[];
  selected?: boolean;
  /** slot number shown in the title (Ctrl+N toggles the tile) */
  num?: number;
  theme?: Theme;
  /** active filter query (f) */
  filter?: string;
  /** filter prompt is open — show the typing caret */
  filtering?: boolean;
  /** highlighted row within the filtered list, or -1 */
  cursor?: number;
  /** process awaiting kill confirmation (k → y/n) */
  killTarget?: KillTarget | null;
  /** last kill result line */
  notice?: string | null;
}

export function ProcTile({
  width, height, procs, selected, num, theme = COLOR_THEME,
  filter = '', filtering = false, cursor = -1, killTarget = null, notice = null,
}: Props) {
  const inner = width - 4;
  const footer = killTarget
    ? `kill ${killTarget.pid} (${killTarget.name})? y/n`
    : notice;
  const maxRows = Math.max(1, height - 3 - (footer ? 1 : 0));
  // fixed columns: marker(3) + pid(7) + gap(1) + name(15) + gap(1) + cpu(6) + mem(6) + gap(2) + user(9)
  const nameW = 15; // Linux comm names are capped at 15 chars
  const cmdW = Math.max(8, inner - 50); // command line gets the rest
  const filtered = filterProcs(procs, filter);
  // scroll so the cursor row stays visible
  const start = cursor >= maxRows ? cursor - maxRows + 1 : 0;
  const rows = filtered.slice(start, start + maxRows);

  const title =
    'Processes' +
    (filtering || filter ? ` · filter: ${filter}${filtering ? '▏' : ''}` : '');

  const header =
    '   ' +
    'PID'.padStart(7) + ' ' +
    'NAME'.padEnd(nameW) + ' ' +
    'COMMAND'.padEnd(cmdW) +
    'CPU%'.padStart(6) +
    'MEM%'.padStart(6) + '  ' +
    'USER';

  return (
    <Tile title={title} id="proc" num={num} theme={theme} width={width} height={height} selected={selected}>
      <Text dimColor wrap="truncate-end">{header}</Text>
      {rows.map((p, i) => {
        const isCursor = selected && start + i === cursor;
        // full command line (btop-style); blank when unavailable — name has its own column
        const cmd = (p.command ?? '').trim();
        return (
          <Text key={p.pid} wrap="truncate-end" inverse={isCursor} bold={isCursor}>
            <Text color={theme.accent}>{isCursor ? '❯' : ' '}</Text>
            <Text color={resolveColor(theme, cpuSlot(p.cpu) ?? 'ok')}>{HIVE_FULL}</Text>{' '}
            {String(p.pid).padStart(7)}{' '}
            {p.name.slice(0, nameW).padEnd(nameW)}{' '}
            {cmd.slice(0, cmdW).padEnd(cmdW)}
            <Text color={resolveColor(theme, cpuSlot(p.cpu))}>{p.cpu.toFixed(1).padStart(6)}</Text>
            {p.mem.toFixed(1).padStart(6)}{'  '}
            {(p.user ?? '').slice(0, 9).padEnd(9)}
          </Text>
        );
      })}
      {footer && (
        <Text color={resolveColor(theme, killTarget ? 'warn' : 'ok')} wrap="truncate-end">
          {footer}
        </Text>
      )}
    </Tile>
  );
}
