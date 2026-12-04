import React from 'react';
import { Text } from 'ink';
import { HIVE_EMPTY, HIVE_FULL, loadSlot } from '../lib/graph.js';
import { COLOR_THEME, resolveColor, type Theme } from '../lib/theme.js';
import { packHive, hexHiveRows, type HiveRow } from '../lib/hive.js';

export interface HiveNode {
  /** unique key for React */
  key: string;
  /** load percentage 0–100 picks the health colour; null = unknown/grey */
  load: number | null;
  /** override the load-derived colour slot (e.g. rx/tx traffic colours) */
  slot?: 'ok' | 'warn' | 'crit' | 'rx' | 'tx';
}

interface Props {
  nodes: HiveNode[];
  width: number;
  /** max rows to draw; extra nodes are reported as "… N more" */
  maxRows?: number;
  /** draw a centred hexagon-shaped hive instead of packed rows */
  hexShape?: boolean;
  theme?: Theme;
}

/** New Relic-style node hive: one hexagon per node, coloured by health. */
export function Hive({ nodes, width, maxRows = Infinity, hexShape = false, theme = COLOR_THEME }: Props) {
  const rows: HiveRow<HiveNode>[] = hexShape
    ? hexHiveRows(nodes, width, Math.max(1, Math.min(maxRows, Math.ceil((Math.sqrt(4 * nodes.length + 1) - 1) / 2))))
    : packHive(nodes, width, maxRows);
  const shown = rows.reduce((n, r) => n + r.nodes.length, 0);
  return (
    <>
      {rows.map((row, ri) => (
        <Text key={ri} wrap="truncate-end">
          {' '.repeat(row.indent)}
          {row.nodes.map((node, ni) => (
            <React.Fragment key={node.key}>
              {ni > 0 ? ' ' : ''}
              <Text color={node.load == null ? resolveColor(theme, 'muted') : resolveColor(theme, node.slot ?? loadSlot(node.load))}>
                {node.load == null || node.load <= 0 ? HIVE_EMPTY : HIVE_FULL}
              </Text>
            </React.Fragment>
          ))}
        </Text>
      ))}
      {shown < nodes.length && (
        <Text dimColor>… {nodes.length - shown} more</Text>
      )}
    </>
  );
}
