import React from 'react';
import { Box, Text } from 'ink';
import { resolveColor, type Theme } from '../lib/theme.js';
import { VERSION } from '../lib/version.js';

/** Plain-text banner. */
const HIVEMON: string[] = ['HIVE'];

import { useEffect, useState } from 'react';

/** Line-art bee — the hive's own worker, wings out, stripes on. Resting frame. */
const BEE: string[] = [
  '    \\     /    ',
  '     \\   /     ',
  '    ( o o )    ',
  '   / \\ ^ / \\   ',
  '  /  |===|  \\  ',
  '  \\  |---|  /  ',
  '   \\ |===| /   ',
  "     '---'     ",
  '       v       ',
];

/** Wings raised. Same 9×15 box as every frame, so the layout never jumps. */
const BEE_WINGS_UP: string[] = [
  '    |     |    ',
  '    |     |    ',
  '    ( o o )    ',
  '     \\ ^ /     ',
  '     |===|     ',
  '     |---|     ',
  '     |===|     ',
  "     '---'     ",
  '       v       ',
];

/** Wings folded down. */
const BEE_WINGS_DOWN: string[] = [
  '               ',
  '               ',
  '    ( o o )    ',
  '     \\ ^ /     ',
  '    \\|===|/    ',
  '    /|---|\\    ',
  '   / |===| \\   ',
  "     '---'     ",
  '       v       ',
];

// Frame-based banner, à la Copilot CLI's ASCII banner: fixed-duration frames,
// a bounded run (<2s, never delaying interaction), and an opt-out for
// accessibility. Color stays a semantic theme role ('warn'), not a fixed hue.
const BEE_CYCLE: string[][] = [BEE_WINGS_UP, BEE, BEE_WINGS_DOWN, BEE];
const FRAME_MS = 120; // ~8fps: fast enough to read as motion, slow enough to avoid flicker
const CYCLES = 4; // 16 frames ≈ 1.9s, then rest forever

function beeAnimEnabled(): boolean {
  return (
    !process.env.HIVEMON_NO_ANIM &&
    !process.env.CI &&
    Boolean(process.stdout.isTTY)
  );
}

/** Current banner frame; returns the resting bee once the run is over (or off). */
function useBeeBanner(): string[] {
  const [tick, setTick] = useState(() => (beeAnimEnabled() ? 0 : -1));
  useEffect(() => {
    if (tick < 0) return;
    const total = BEE_CYCLE.length * CYCLES;
    const id = setInterval(() => {
      setTick((t) => (t + 1 >= total ? -1 : t + 1));
    }, FRAME_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return tick < 0 ? BEE : BEE_CYCLE[tick % BEE_CYCLE.length]!;
}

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
        {useBeeBanner().map((line, i) => (
          <Text key={`bee-${i}`} color={resolveColor(theme, 'warn')}>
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
