import React from 'react';
import { Text } from 'ink';
import type { Systeminformation as SI } from 'systeminformation';
import { Tile } from './Tile.js';
import { Hive, type HiveNode } from './Hive.js';
import { fmtBytes, fmtRate } from '../lib/format.js';
import { COLOR_THEME, resolveColor, type Theme } from '../lib/theme.js';

interface Props {
  width: number;
  height: number;
  net: SI.NetworkStatsData | null;
  /** all interfaces — one hive node each */
  netAll?: SI.NetworkStatsData[];
  rxHist: number[];
  txHist: number[];
  selected?: boolean;
  /** slot number shown in the title (Ctrl+N toggles the tile) */
  num?: number;
  /** kept for API compatibility; the hive updates with live samples */
  phase?: number;
  theme?: Theme;
}

export function NetTile({ width, height, net, netAll = [], selected, num, theme = COLOR_THEME }: Props) {
  const inner = width - 4;
  const ifaces = netAll.length > 0 ? netAll : net ? [net] : [];
  // node health from traffic: quiet links idle (⬡), busy links light up
  const peak = Math.max(1, ...ifaces.map((n) => (n.rx_sec ?? 0) + (n.tx_sec ?? 0)));
  const nodes: HiveNode[] = ifaces.map((n) => {
    const rate = (n.rx_sec ?? 0) + (n.tx_sec ?? 0);
    const load = (rate / peak) * 100;
    return { key: n.iface, load: rate <= 0 ? 0 : Math.max(1, load), slot: load >= 85 ? 'crit' : load >= 60 ? 'warn' : 'ok' };
  });
  return (
    <Tile title="Network" id="net" num={num} theme={theme} width={width} height={height} selected={selected}>
      {ifaces.length > 0 ? (
        <>
          <Hive nodes={nodes} width={inner} maxRows={Math.max(1, height - 5)} theme={theme} />
          {net && (
            <>
              <Text wrap="truncate-end">
                <Text color={resolveColor(theme, 'ok')}>⬢</Text> {net.iface}
              </Text>
              <Text wrap="truncate-end">
                ↓ <Text color={resolveColor(theme, 'rx')} bold>{fmtRate(net.rx_sec ?? 0)}</Text>  total {fmtBytes(net.rx_bytes)}
              </Text>
              <Text wrap="truncate-end">
                ↑ <Text color={resolveColor(theme, 'tx')} bold>{fmtRate(net.tx_sec ?? 0)}</Text>  total {fmtBytes(net.tx_bytes)}
              </Text>
            </>
          )}
        </>
      ) : (
        <Text dimColor>no network data</Text>
      )}
    </Tile>
  );
}
