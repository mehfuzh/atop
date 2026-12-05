import React from 'react';
import { Box, Text } from 'ink';
import { resolveColor, type Theme } from '../lib/theme.js';
import { VERSION } from '../lib/version.js';

/** Plain-text banner. */
const HIVEMON: string[] = ['HIVE'];

/** Line-art cat keeping watch over the hive. */
const CAT: string[] = [
  '  /\\_____/\\  ',
  ' /  o   o  \\ ',
  '( ==  ^  == )',
  ' )         ( ',
  '(           )',
  '( (  )   (  ) )',
  '(__(_)___(_)__)',
];

export interface SplashProps {
  /** display theme; the splash takes its colours from it */
  theme: Theme;
}

export function Splash({ theme }: SplashProps) {
  return (
      <Box flexDirection="column" alignItems="flex-start" justifyContent="center" width="100%" height="100%">
        <Box flexDirection="column" alignItems="flex-start">
          {HIVEMON.map((line, i) => (
            <Text key={`hive-${i}`} bold color={resolveColor(theme, 'brand')}>
            {line}
          </Text>
        ))}
      </Box>
            <Box flexDirection="column" alignItems="flex-start" marginTop={1}>
        {CAT.map((line, i) => (
          <Text key={`cat-${i}`} color={resolveColor(theme, 'warn')}>
            {line}
          </Text>
        ))}
      </Box>
          <Box flexDirection="column" alignItems="flex-start" marginTop={1}>
          <Text dimColor>v{VERSION}</Text>
        <Text dimColor>hive + monitor — machine and AI agents in one view</Text>
            <Text color={resolveColor(theme, 'ok')}>collecting honey [....] </Text>
      </Box>
    </Box>
  );
}

export default Splash;
