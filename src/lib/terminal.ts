import { execFile } from 'node:child_process';

/** What the terminal's background looks like. */
export type Background = 'light' | 'dark';

/**
 * Parse an OSC 11 colour reply (`ESC ]11;rgb:RRRR/GGGG/BBBB`), where each
 * component is 1–4 hex digits. Returns normalised 0–1 components, or null.
 */
export function parseOsc11(data: string): [number, number, number] | null {
  const m = /\x1b\]11;rgb:([0-9a-fA-F]{1,4})\/([0-9a-fA-F]{1,4})\/([0-9a-fA-F]{1,4})/.exec(data);
  if (!m) return null;
  const norm = (h: string) => parseInt(h, 16) / ((1 << (4 * h.length)) - 1);
  return [norm(m[1]!), norm(m[2]!), norm(m[3]!)];
}

/** Perceived brightness (Rec. 709 luma); > 0.5 counts as a light background. */
export function isLightColor(rgb: [number, number, number]): boolean {
  const [r, g, b] = rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5;
}

/**
 * Read the background from COLORFGBG (rxvt & friends): the last field is the
 * ANSI background index — 0–6 and 8 are dark, 7 and 15 are light.
 */
export function backgroundFromColorFgbg(env?: string): Background | null {
  if (!env) return null;
  const last = env.split(';').pop() ?? '';
  if (!/^\d+$/.test(last)) return null;
  const n = parseInt(last, 10);
  if (n === 7 || n === 15) return 'light';
  if (n <= 6 || n === 8) return 'dark';
  return null;
}

/**
 * Ask the terminal itself for its background colour with an OSC 11 query.
 * Resolves null when not on a TTY, the terminal doesn't answer, or it takes
 * longer than `timeoutMs`. Restores the previous raw-mode state afterwards.
 */
export function queryTerminalBackground(timeoutMs = 300): Promise<Background | null> {
  const stdin = process.stdin;
  if (!stdin.isTTY || !process.stdout.isTTY) return Promise.resolve(null);
  const wasRaw = stdin.isRaw ?? false;
  return new Promise((resolve) => {
    let buf = '';
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = (bg: Background | null) => {
      clearTimeout(timer);
      stdin.removeListener('data', onData);
      stdin.setRawMode(wasRaw);
      resolve(bg);
    };
    const onData = (chunk: Buffer) => {
      buf += chunk.toString('latin1');
      const rgb = parseOsc11(buf);
      if (rgb) done(isLightColor(rgb) ? 'light' : 'dark');
    };
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
    timer = setTimeout(() => done(null), timeoutMs);
    // BEL terminator is understood by more terminals than ST.
    process.stdout.write('\x1b]11;?\x07');
  });
}

/** macOS system appearance as a last resort (key absent = light mode). */
function macosBackground(): Promise<Background | null> {
  if (process.platform !== 'darwin') return Promise.resolve(null);
  return new Promise((resolve) => {
    execFile('defaults', ['read', '-g', 'AppleInterfaceStyle'], { timeout: 500 }, (err, stdout) => {
      if (err) resolve('light');
      else resolve(stdout.trim().toLowerCase() === 'dark' ? 'dark' : 'light');
    });
  });
}

/**
 * Detect whether the terminal has a light or dark background:
 * OSC 11 query first (the terminal's own answer), then COLORFGBG, then the
 * macOS appearance; dark is the final fallback.
 */
export async function detectBackground(): Promise<Background> {
  const queried = await queryTerminalBackground();
  if (queried) return queried;
  const fromEnv = backgroundFromColorFgbg(process.env.COLORFGBG);
  if (fromEnv) return fromEnv;
  const fromOs = await macosBackground();
  if (fromOs) return fromOs;
  return 'dark';
}
