import React from 'react';
import { Text } from 'ink';
import { Tile } from './Tile.js';
import {
  KIND_SLOT, STATE_GLYPH, STATE_SLOT, fmtTokens, sessionHive, shortId, shortModel, telemetryHint,
  type AgentSession,
} from '../lib/agents.js';
import { hexHiveRows } from '../lib/hive.js';
import { COLOR_THEME, resolveColor, type Theme } from '../lib/theme.js';

interface Props {
  width: number;
  height: number;
  sessions: AgentSession[];
  /** OTLP receiver port, for the setup hint */
  port: number;
  /** receiver failed to start */
  error?: string | null;
  selected?: boolean;
  /** slot number shown in the title (Ctrl+N toggles the tile) */
  num?: number;
  theme?: Theme;
}

/** One row per agent session: status first (Herdr's lesson), tokens second. */
export function AgentsTile({ width, height, sessions, port, error = null, selected, num, theme = COLOR_THEME }: Props) {
  const inner = width - 4;
  const working = sessions.filter((s) => s.state === 'working').length;
  const blocked = sessions.filter((s) => s.state === 'blocked').length;
  const title = 'Agents' + (sessions.length
    ? ` · ${sessions.length} session${sessions.length === 1 ? '' : 's'}${blocked ? ` · ${blocked} blocked` : working ? ` · ${working} working` : ''}`
    : '');

  // empty state: "no agent configured" once the shell has the env vars,
  // otherwise show how to turn telemetry on — never a blank tile
  if (!sessions.length) {
    const configured = process.env.CLAUDE_CODE_ENABLE_TELEMETRY === '1';
    const hint = error ? [error] : telemetryHint(port, configured);
    return (
      <Tile title={title} id="agents" num={num} theme={theme} width={width} height={height} selected={selected}>
        {hint.slice(0, Math.max(1, height - 2)).map((line, i) => (
          <Text key={i} dimColor={i === 0 || configured} color={i === 0 || configured ? undefined : resolveColor(theme, 'muted')} wrap="truncate-end">
            {line}
          </Text>
        ))}
      </Tile>
    );
  }

  // session hive above the rows: working agents light up filled in their
  // kind colour, blocked ones amber, quiet ones stay hollow grey. Only when
  // the slot has room for the hive plus at least one row.
  const cells = sessionHive(new Map(sessions.map((s) => [s.id, s])));
  const hiveRows = height >= 5
    ? hexHiveRows(cells, inner, height >= 7 ? 2 : 1)
    : [];
  const maxRows = Math.max(1, height - 3 - hiveRows.length);
  const rows = sessions.slice(0, maxRows);
  // glyph(2) + kind(8) + id(9) + state(8) + tokens(7) fixed; model gets the
  // rest, capped (cost column removed — claude transcripts rarely record it)
  const modelW = Math.max(6, Math.min(32, inner - 36));
  const header = '  ' + 'AGENT'.padEnd(8) + ' ' + 'SESSION'.padEnd(9) + 'MODEL'.padEnd(modelW) + ' ' + 'STATE'.padEnd(8) + 'TOKENS'.padStart(7);

  return (
    <Tile title={title} id="agents" num={num} theme={theme} width={width} height={height} selected={selected}>
      <Text dimColor wrap="truncate-end">{header}</Text>
      {hiveRows.map((row, r) => (
        <Text key={`h${r}`} wrap="truncate-end">
          {' '.repeat(row.indent)}
          {row.nodes.map((cell, c) => (
            <Text key={c} color={resolveColor(theme, cell.slot)}>{cell.glyph}{c < row.nodes.length - 1 ? ' ' : ''}</Text>
          ))}
        </Text>
      ))}
        {rows.map((s) => {
          // compact name first; only truly long names get an ellipsis
          const full = s.model ? shortModel(s.model) : '—';
          const model = full.length > modelW ? full.slice(0, modelW - 1) + '…' : full;
          return (
        <Text key={s.id} wrap="truncate-end">
          <Text color={resolveColor(theme, STATE_SLOT[s.state])}>{STATE_GLYPH[s.state]}</Text>{' '}
          <Text color={resolveColor(theme, KIND_SLOT[s.kind])}>{s.kind.padEnd(8)}</Text>{' '}
          {shortId(s.id).padEnd(9)}
            {model.padEnd(modelW)}{' '}
          <Text color={resolveColor(theme, STATE_SLOT[s.state])}>{s.state.padEnd(8)}</Text>
          {fmtTokens(s.tokens).padStart(7)}
        </Text>
          );
        })}
    </Tile>
  );
}
