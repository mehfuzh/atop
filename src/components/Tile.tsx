import React from 'react';
import { Box, Text } from 'ink';
import cliBoxes from 'cli-boxes';
import { COLOR_THEME, tileColor, type Theme } from '../lib/theme.js';
import type { TileId } from '../lib/layout.js';

interface TileProps {
  title: string;
  /** which tile kind this is — picks the theme colour */
  id: TileId;
  /** slot number (1-based) shown in the title — Ctrl+N toggles this tile */
  num?: number;
  theme?: Theme;
  width?: number | string;
  height?: number | string;
  flexGrow?: number;
  selected?: boolean;
  children: React.ReactNode;
}

export function Tile({ title, id, num, theme = COLOR_THEME, width, height, flexGrow, selected = false, children }: TileProps) {
  const base = tileColor(theme, id);
  const borderColor = selected ? theme.accent : base;
  const label = `${selected ? theme.marker : ''}${num != null ? `[${num}] ` : ''}${title}`;
  const box = cliBoxes[theme.borderStyle];
  // Ink has no border-title support (and no absolute top/left offsets), so
  // draw the top border line ourselves with the label embedded in it, and
  // let Ink draw the remaining three sides.
  if (typeof width === 'number' && width >= 6) {
    // corners (2) + leading dash (1) + spaces around the label (2)
    const maxLabel = width - 5;
    const text = label.length > maxLabel ? `${label.slice(0, maxLabel - 1)}…` : label;
    const fill = box.top.repeat(width - 5 - text.length);
    return (
      <Box flexDirection="column" width={width} height={height} flexGrow={flexGrow}>
        <Text wrap="truncate-end">
          <Text color={borderColor}>{box.topLeft}{box.top} </Text>
          <Text color={borderColor} bold>{text}</Text>
          <Text color={borderColor}> {fill}{box.topRight}</Text>
        </Text>
        <Box
          flexDirection="column"
          borderStyle={theme.borderStyle}
          borderColor={borderColor}
          borderTop={false}
          flexGrow={1}
          paddingX={1}
          overflow="hidden"
        >
          {children}
        </Box>
      </Box>
    );
  }
  // width unknown or too narrow for an embedded label: plain border, title inside
  return (
    <Box
      flexDirection="column"
      borderStyle={theme.borderStyle}
      borderColor={borderColor}
      width={width}
      height={height}
      flexGrow={flexGrow}
      paddingX={1}
      overflow="hidden"
    >
      <Text color={borderColor} bold wrap="truncate-end">{label}</Text>
      {children}
    </Box>
  );
}
