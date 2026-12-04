import type { TileId } from './layout.js';

/** Character set used to draw bars and waves. */
export interface Glyphs {
  /** eight-level ramp, low → high */
  ramp: string;
  /** solid "full" cell */
  full: string;
  /** empty cell */
  empty: string;
  /** back-wall shading, far → near */
  wall: [string, string];
}

/** Box-drawing/block glyphs used by the colour theme. */
export const UNICODE_GLYPHS: Glyphs = {
  ramp: '▁▂▃▄▅▆▇█',
  full: '█',
  empty: '░',
  wall: ['░', '▒'],
};

/** The three display modes; the hive style is shared by all of them. */
export type ThemeName = 'white' | 'dark' | 'color';

/**
 * The terminal's 16 named colour slots (ANSI 0–7 and their bright variants).
 * Themes name these slots instead of hard-coded hex/rgb values, so the
 * terminal's own palette decides what "green" or "cyan" actually looks like.
 * `gray` is chalk's alias for `blackBright`.
 */
export type AnsiColor =
  | 'black' | 'red' | 'green' | 'yellow' | 'blue' | 'magenta' | 'cyan' | 'white'
  | 'gray' | 'redBright' | 'greenBright' | 'yellowBright'
  | 'blueBright' | 'magentaBright' | 'cyanBright' | 'whiteBright';

/** Every terminal colour name a theme may use, as a runtime list. */
export const ANSI_COLORS: AnsiColor[] = [
  'black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white',
  'gray', 'redBright', 'greenBright', 'yellowBright',
  'blueBright', 'magentaBright', 'cyanBright', 'whiteBright',
];

export function isAnsiColor(value: string): value is AnsiColor {
  return (ANSI_COLORS as string[]).includes(value);
}

/** Semantic colour slots — what a colour *means*, never which one it is. */
export type ColorSlot =
  /** normal text */
  | 'fg'
  /** secondary text: hints, units, unavailable data */
  | 'muted'
  /** selected tile / emphasis */
  | 'accent'
  /** load below the warning threshold */
  | 'ok'
  /** load approaching saturation, and the paused indicator */
  | 'warn'
  /** load at/over the saturation threshold */
  | 'crit'
  /** inbound traffic: network download, disk read */
  | 'rx'
  /** outbound traffic: network upload, disk write */
  | 'tx'
  /** the qtop name in the header */
  | 'brand'
  /** per-tile slots */
  | TileId;

export const COLOR_SLOTS: ColorSlot[] = [
  'fg', 'muted', 'accent', 'ok', 'warn', 'crit', 'rx', 'tx', 'brand',
  'cpu', 'gpu', 'mem', 'net', 'disk', 'proc',
];

export interface Theme {
  name: ThemeName;
  label: string;
  /** single colour used by the mono themes */
  mono: boolean;
  /** terminal background colour for the whole dashboard; undefined = terminal default */
  bg?: AnsiColor;
  /** terminal colour name behind every semantic slot */
  colors: Record<ColorSlot, AnsiColor>;
  /** main foreground colour */
  fg: AnsiColor;
  /** dimmed text colour */
  muted: AnsiColor;
  /** colour of the selected tile */
  accent: AnsiColor;
  /** per-tile colours (ignored by mono themes) */
  tileColors: Record<TileId, AnsiColor>;
  /** border style for the tiles */
  borderStyle: 'single' | 'round' | 'bold' | 'double' | 'classic' | 'arrow';
  glyphs: Glyphs;
  /** marker drawn in front of the selected tile title */
  marker: string;
}

/** Fill a theme's slots, keeping fg/muted/accent and the tile slots in sync. */
function withSlots(
  theme: Omit<Theme, 'colors' | 'fg' | 'muted' | 'accent' | 'tileColors'>,
  colors: Record<ColorSlot, AnsiColor>
): Theme {
  return {
    ...theme,
    colors,
    fg: colors.fg,
    muted: colors.muted,
    accent: colors.accent,
    tileColors: {
      cpu: colors.cpu,
      gpu: colors.gpu,
      mem: colors.mem,
      net: colors.net,
      disk: colors.disk,
      proc: colors.proc,
    },
  };
}

/** The slot table every theme fills in; mono themes use one colour throughout. */
function monoSlots(fg: AnsiColor, muted: AnsiColor, accent: AnsiColor): Record<ColorSlot, AnsiColor> {
  const slots = {} as Record<ColorSlot, AnsiColor>;
  for (const slot of COLOR_SLOTS) slots[slot] = fg;
  slots.fg = fg;
  slots.muted = muted;
  slots.accent = accent;
  return slots;
}

/** btop-like colours with block glyphs, all from terminal slots — the default mode. */
export const COLOR_THEME: Theme = withSlots(
  {
    name: 'color',
    label: 'color',
    mono: false,
    borderStyle: 'round',
    glyphs: UNICODE_GLYPHS,
    marker: '⬢ ',
  },
  {
    fg: 'white',
    muted: 'gray',
    accent: 'white',
    ok: 'green',
    warn: 'yellow',
    crit: 'red',
    rx: 'cyan',
    tx: 'magenta',
    brand: 'magenta',
    cpu: 'green',
    gpu: 'magenta',
    mem: 'yellow',
    net: 'blue',
    disk: 'red',
    proc: 'cyan',
  }
);

/** Light "white" mode: one-colour black-on-white, like paper. */
export const WHITE_THEME: Theme = withSlots(
  {
    name: 'white',
    label: 'white',
    mono: true,
    bg: 'white',
    borderStyle: 'classic',
    glyphs: UNICODE_GLYPHS,
    marker: '> ',
  },
  monoSlots('black', 'gray', 'black')
);

/** Dark mode: white-on-black blocks, 1990 terminal look. */
export const DARK_THEME: Theme = withSlots(
  {
    name: 'dark',
    label: 'dark',
    mono: true,
    bg: 'black',
    borderStyle: 'classic',
    glyphs: UNICODE_GLYPHS,
    marker: '> ',
  },
  monoSlots('white', 'gray', 'whiteBright')
);

/** Every mode, in cycle order. */
export const THEME_NAMES: ThemeName[] = ['white', 'dark', 'color'];

export function isThemeName(value: string): value is ThemeName {
  return (THEME_NAMES as string[]).includes(value);
}

/** The theme with that name; unknown names fall back to the color mode. */
export function getTheme(name: ThemeName): Theme {
  switch (name) {
    case 'color':
      return COLOR_THEME;
    case 'white':
      return WHITE_THEME;
    case 'dark':
      return DARK_THEME;
    default:
      return COLOR_THEME;
  }
}

/** The theme after `name` in the cycle (used by the `t` key). */
export function nextTheme(name: ThemeName): ThemeName {
  const i = THEME_NAMES.indexOf(name);
  return THEME_NAMES[(i + 1) % THEME_NAMES.length];
}

/** A theme choice from the command line / environment, including auto-sync. */
export type ThemeRequest = ThemeName | 'auto';

/**
 * Like parseTheme, but returns the requested *name* and understands `auto`
 * (the default): the mono mode is then synced to the terminal's background.
 * Unknown values fall back to auto; argv wins over the environment.
 */
export function parseThemeRequest(argv: string[] = [], env?: string): ThemeRequest {
  const asRequest = (value: string | undefined): ThemeRequest | null => {
    if (value === 'auto') return 'auto';
    if (value && isThemeName(value)) return value;
    return null;
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? '';
    if (arg === '--theme' || arg === '-t') {
      const request = asRequest(argv[i + 1]);
      if (request) return request;
      i++;
    } else if (arg.startsWith('--theme=')) {
      const request = asRequest(arg.slice('--theme='.length));
      if (request) return request;
    }
  }
  return asRequest(env) ?? 'auto';
}

/** The mono theme that matches the terminal's background (auto mode). */
export function themeForBackground(bg: 'light' | 'dark'): Theme {
  return bg === 'light' ? WHITE_THEME : DARK_THEME;
}

/**
 * Resolve the theme from the command line and the environment.
 * Accepts `--theme=name`, `--theme name`, `-t name` and `QTOP_THEME`.
 * Defaults to the color mode; the hive style applies in every mode.
 */
export function parseTheme(argv: string[] = [], env?: string): Theme {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? '';
    if (arg === '--theme' || arg === '-t') {
      const value = argv[i + 1];
      if (value && isThemeName(value)) return getTheme(value);
      i++;
    } else if (arg.startsWith('--theme=')) {
      const value = arg.slice('--theme='.length);
      if (isThemeName(value)) return getTheme(value);
    }
  }
  if (env && isThemeName(env)) return getTheme(env);
  return COLOR_THEME;
}

/** The terminal colour name behind a slot, ignoring the mono collapse. */
export function slotColor(theme: Theme, slot: ColorSlot): AnsiColor {
  return theme.colors[slot] ?? theme.colors.fg;
}

/** Colour of a tile in this theme — mono themes use their single colour. */
export function tileColor(theme: Theme, id: TileId): AnsiColor {
  if (theme.mono) return theme.fg;
  return slotColor(theme, id);
}

/**
 * Map a semantic slot (ok/warn/crit/rx/tx/…) onto a terminal colour: the mono
 * themes collapse every slot to their single foreground colour.
 */
export function resolveColor(theme: Theme, slot?: ColorSlot): AnsiColor | undefined {
  if (!slot) return undefined;
  if (theme.mono) return theme.fg;
  return slotColor(theme, slot);
}
