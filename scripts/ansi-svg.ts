/** Minimal ANSI (SGR) -> SVG renderer for terminal screenshots. */

/** A terminal surface: background, default ink and the 16 ANSI slots. */
interface Surface {
  bg: string;
  fg: string;
  title: string;
  chrome: string;
  palette: Record<number, string>;
}

/** Dark terminal (Tokyo Night-ish). */
const DARK: Surface = {
  bg: '#1a1b26',
  fg: '#c0caf5',
  title: '#565f89',
  chrome: '#16161e',
  palette: {
    30: '#565f89', 31: '#f7768e', 32: '#9ece6a', 33: '#e0af68',
    34: '#7aa2f7', 35: '#bb9af7', 36: '#7dcfff', 37: '#a9b1d6',
    90: '#565f89', 91: '#f7768e', 92: '#9ece6a', 93: '#e0af68',
    94: '#7aa2f7', 95: '#bb9af7', 96: '#7dcfff', 97: '#c0caf5',
  },
};

/** Sepia paper terminal: warm background, dark brown ink, muted hues. */
const SEPIA: Surface = {
  bg: '#f4ecd8',
  fg: '#4a3f35',
  title: '#9c8b76',
  chrome: '#e9dfc7',
  palette: {
    30: '#4a3f35', 31: '#a04b3c', 32: '#5f7a3d', 33: '#9a7b2f',
    34: '#4f6d8f', 35: '#8a5a83', 36: '#3f7d7a', 37: '#6b5d4f',
    90: '#9c8b76', 91: '#b0563f', 92: '#6b8a42', 93: '#a8862f',
    94: '#57799e', 95: '#96628e', 96: '#468a86', 97: '#332b22',
  },
};

const FONT = "Menlo, Monaco, 'Courier New', monospace";
const FONT_SIZE = 14;
const CHAR_W = FONT_SIZE * 0.6;
const LINE_H = 17;
const PAD_X = 16;
const PAD_Y = 12;
const CHROME_H = 36;

interface Run {
  text: string;
  fg: string;
  bold: boolean;
  dim: boolean;
}

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function parseLine(line: string, state: { fg: string; bold: boolean; dim: boolean }, surface: Surface): Run[] {
  const runs: Run[] = [];
  const re = /\x1b\[([0-9;?]*)([A-Za-z])/g;
  let pos = 0;
  let m: RegExpExecArray | null;

  const pushText = (text: string) => {
    if (text.length > 0) runs.push({ text, ...state });
  };

  while ((m = re.exec(line)) !== null) {
    pushText(line.slice(pos, m.index));
    pos = re.lastIndex;
    if (m[2] !== 'm') continue; // ignore cursor movement etc.
    const codes = (m[1] || '0').split(';').map(Number);
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i];
        if (c === 0) { state.fg = surface.fg; state.bold = false; state.dim = false; }
      else if (c === 1) state.bold = true;
      else if (c === 2) state.dim = true;
      else if (c === 22) { state.bold = false; state.dim = false; }
        else if (c === 39) state.fg = surface.fg;
        else if (surface.palette[c]) state.fg = surface.palette[c]!;
      else if (c === 38 && codes[i + 1] === 2) {
        state.fg = `rgb(${codes[i + 2]},${codes[i + 3]},${codes[i + 4]})`;
        i += 4;
      } else if (c === 38 && codes[i + 1] === 5) {
        i += 2; // 256-color: fall back to current fg
      }
    }
  }
  pushText(line.slice(pos));
  return runs;
}

export function ansiToSvg(
  ansi: string,
  opts: { columns: number; rows: number; title: string; surface?: 'dark' | 'sepia' }
): string {
  const { columns, rows, title } = opts;
  const surface = opts.surface === 'sepia' ? SEPIA : DARK;
  const width = Math.ceil(PAD_X * 2 + columns * CHAR_W);
  const height = CHROME_H + PAD_Y * 2 + rows * LINE_H;
  const state = { fg: surface.fg, bold: false, dim: false };

  const lines = ansi.split('\n').slice(0, rows).map((line, i) => {
    const y = CHROME_H + PAD_Y + i * LINE_H + 13;
    // Pin every glyph to its own cell with a per-character x list: hexagon
    // and block glyphs are wider than one text advance in many fonts, and
    // letting them flow shifts the rest of the line (the "distorted" look).
    let col = 0;
    const tspans = parseLine(line, state, surface)
      .map((r) => {
        const chars = Array.from(r.text);
        const xs = chars
          .map((_, j) => Math.round((PAD_X + (col + j) * CHAR_W) * 100) / 100)
          .join(' ');
        col += chars.length;
        const attrs =
          ` x="${xs}"` +
          (r.fg !== surface.fg ? ` fill="${r.fg}"` : '') +
          (r.bold ? ' font-weight="bold"' : '') +
          (r.dim ? ' opacity="0.6"' : '');
        return `<tspan${attrs}>${esc(r.text)}</tspan>`;
      })
      .join('');
    return `  <text x="${PAD_X}" y="${y}" xml:space="preserve">${tspans}</text>`;
  });

  // Assemble the document from fragments — never one literal SVG block.
  // (A complete

![Image](http://127.0.0.1:34561/v1/images/fe4bcce0-e343-4c2e-9a6e-636c85c10fc2.svg)

literal in this source keeps getting rewritten
  // into a markdown image link by the editing pipeline; fragments are safe.)
  const open = '<' + 'svg';
  const close = '</' + 'svg>';
  const parts = [
    `${open} xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `  <rect width="${width}" height="${height}" rx="10" fill="${surface.bg}"/>`,
    `  <path d="M0 10 a10 10 0 0 1 10 -10 h${width - 20} a10 10 0 0 1 10 10 v${CHROME_H - 10} h-${width} z" fill="${surface.chrome}"/>`,
    `  <circle cx="20" cy="18" r="6" fill="#ff5f57"/>`,
    `  <circle cx="40" cy="18" r="6" fill="#febc2e"/>`,
    `  <circle cx="60" cy="18" r="6" fill="#28c840"/>`,
    `  <text x="${width / 2}" y="23" text-anchor="middle" fill="${surface.title}" font-family="${FONT}" font-size="13">${esc(title)}</text>`,
    `  <g font-family="${FONT}" font-size="${FONT_SIZE}" fill="${surface.fg}">`,
    ...lines,
    `  </g>`,
    close,
  ];
  return parts.join('\n') + '\n';
}
