# qtop

A btop-like tiled system monitor for your terminal, built with TypeScript, Ink, and systeminformation.

![qtop screenshot](docs/screenshot.png)

## Hive style
qtop's style is a **hive**: every monitored unit is a hexagon **node**, packed
into interlocking offset rows and coloured by health — green `⬢` <60%,
amber `⬢` <85%, red `⬢` ≥85%, grey `⬡` idle/unknown. The header rolls the whole
cluster up: `⬢ healthy ⬢ warning ⬢ critical`. The hive style applies in both
display modes (auto, color).

## Tiles
- **CPU** — Datadog-style hive blocks: one hexagon per core in a dense hexmap,
  coloured by load, plus a health legend, busy-core count and per-core
  honeycomb bars (`⬢⬢⬢⬡⬡`) when there's room
- **GPU** — utilization hive (macOS via `ioreg`, NVIDIA via `nvidia-smi`), VRAM when available
- **Memory** — RAM + swap honeycomb bars
- **Network** — interface hive: one node per interface, lit by traffic; rates for the default iface
- **Disk** — root filesystem honeycomb bar + read/write throughput
- **Processes** — instance list, each row with a health hexagon, process name
  and full command line in separate columns, top by CPU; press `f` to filter
  (by command, name, PID or user), `↑`/`↓` to pick a row and `k` to kill it
  (SIGTERM, after a `y/n` confirmation)
- **Agents** — live AI-agent sessions (Claude Code this release) from their
  OpenTelemetry export: one row per session with a status glyph
  (`●` working, `○` idle, `✓` done, `!` blocked/needs you), model, tokens and
  cost. Each known tool gets its own colour in color mode — claude magenta,
  docent cyan, opencode green (auto/mono collapses them like every slot).
  qtop runs its own loopback OTLP/JSON receiver (port 4318, override
  with `QTOP_OTLP_PORT`) — no external collector needed. qtop also scans
  local processes every few seconds, so every running `claude` (and
  `docent`/`opencode`) shows up as an idle row even without telemetry;
  tokens/cost fill in once it exports. Helper processes (Claude's browser
  bridge, docent's daemon/workers) are ignored, and a session that exports
  telemetry is shown once, not twice.
  Add this to your
  `~/.zshrc` (or export it in the shell you run `claude` from):
  ```sh
  export CLAUDE_CODE_ENABLE_TELEMETRY=1
  export OTEL_METRICS_EXPORTER=otlp OTEL_LOGS_EXPORTER=otlp
  export OTEL_EXPORTER_OTLP_PROTOCOL=http/json
  export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318
  export OTEL_METRIC_EXPORT_INTERVAL=10000   # faster metric updates
  export OTEL_LOGS_EXPORT_INTERVAL=1000      # faster event updates
  claude
  ```
  With the vars set, the tile reads a dim **no agent configured** until a
  session starts exporting; without them it shows the snippet above.
  Any agent that exports OTLP over `http/json` with `session.id` attributes
  (OpenCode, Docent, …) can join the same tile in a later release.

Tiles are movable: `Tab` selects a tile (white border, ◆ marker) and the arrow
keys swap it with the neighbouring tile in that direction. The slot sizes stay
fixed, so any tile can live in any slot and the layout still reflows on resize.

## Install with curl (from the GitHub release)
Requires Node.js 18+ and npm. Downloads the release source, builds it, and
links the `qtop` command globally:
```sh
curl -fsSL https://raw.githubusercontent.com/mehfuzh/qtop/main/install.sh | bash
```
Pick a specific release with `QTOP_VERSION` (defaults to `v0.2.0`):
```sh
curl -fsSL https://raw.githubusercontent.com/mehfuzh/qtop/main/install.sh | QTOP_VERSION=v0.2.0 bash
```
The installer also asks whether to enable **agent telemetry** for the Agents
tile — answering `y` appends the Claude Code OTLP exports to your `~/.zshrc`
(or `~/.bashrc`), only if they aren't there already. Pre-answer it with
`QTOP_TELEMETRY=yes` (or `no` to skip the prompt):
```sh
curl -fsSL https://raw.githubusercontent.com/mehfuzh/qtop/main/install.sh | QTOP_TELEMETRY=yes bash
```
Then run `qtop` from any terminal (at least 80×24). To uninstall: `npm unlink -g qtop`.

## Run from source
```sh
npm install
npm run dev
```

## Modes
Two display modes, both in the hive style: `auto` (the default — monochrome
black/white/gray matched to your terminal's background) and `color` (fixed
btop-like colours with green/amber/red node health). Both draw bars with
block/hex glyphs.

In **auto** mode qtop asks your terminal for its background colour (OSC 11),
falling back to `COLORFGBG` and then the macOS light/dark appearance, and
draws **monochrome** — only black, white and gray slots, no hues. Dark text
on a light terminal, light text on a dark one; node health is encoded by
intensity (grey healthy → white warning → bright critical on dark terminals).
Neither mode paints its own background, so your terminal's colour (sepia,
white, dark, solarized, …) shows through and every text slot stays readable
on it. Pick a mode explicitly at launch to
override:
```sh
qtop --theme=color     # or: qtop --theme color / qtop -t color
QTOP_THEME=color qtop
qtop --theme=auto      # same as the default
```
Press `t` at runtime to switch modes (auto ↔ color), or `a` to re-detect the
terminal's background and re-sync the monochrome palette to it (switches
back to auto).

All colours are **terminal colour slots**: themes only name the terminal's 16
ANSI colours (`green`, `cyan`, `magenta`, `gray`, …) — never hex or RGB values —
so your terminal's palette decides how qtop looks. The drawing code asks for a
semantic slot (`ok`, `warn`, `crit`, `rx`, `tx`, `brand`, or a tile name) and
`src/lib/theme.ts` maps it to a colour.

## Keys
- `q` / `Esc` / `Ctrl+C` — quit
- `space` — pause/resume sampling
- `t` — switch mode (auto ↔ color)
- `a` — re-sync the monochrome palette to the terminal's background
- `Tab` / `Shift+Tab` — select next/previous tile
- `Ctrl+1`…`Ctrl+7` (plain `1`…`7` also works) — turn the tile in that slot
  off/on; slot numbers are shown in the tile titles (`1·CPU …`). A hidden
  tile keeps its slot as a dim placeholder and can still be selected/moved;
  `f` turns the Processes tile back on automatically
- `←` `↑` `↓` `→` — move the selected tile (swaps with its neighbour);
  with the Processes tile selected, `↑`/`↓` move the process cursor instead
- `f` — filter processes (matches command line, name, PID or user; Enter keeps the filter,
  Esc clears it); `↑`/`↓` navigate the filtered list even while typing, and
  the pick stays on the same process as the list re-sorts
- `k` — kill the highlighted process (sends SIGTERM after `y/n` confirmation);
  the picked row is shown inverted with a `❯` marker

## Build
```sh
npm run build
npm start
```

## Launch as `qtop`
Install the `bin` entry globally so you can type `qtop` in any terminal:
```sh
npm run build
chmod +x dist/index.js
npm link
```
Then run `qtop` from anywhere (needs a real terminal at least 80×24).
The link points at this folder's `dist/`, so after changing the source just
re-run `npm run build` — no relink needed. To remove the global command:
```sh
npm unlink -g qtop
```

## Test
Automated tests (Node's built-in test runner via tsx — no extra dependencies):
```sh
npm test
```
- `tests/format.test.ts` / `tests/graph.test.ts` — unit tests for formatting and graph rendering
- `tests/hive.test.ts` — unit tests for the interlocking hive layout
- `tests/layout.test.ts` — unit tests for tile moving/selection
- `tests/stats.test.ts` — smoke test that collects real stats from this machine and checks they're sane

Type-check without emitting:
```sh
npm run typecheck
```

Manual test of the TUI (needs a real terminal at least 80×24):
1. `npm start` (built) or `npm run dev` (source)
2. Check each tile updates ~once per second; sparklines grow over time
3. Generate load (e.g. a download or `yes > /dev/null`) and watch CPU/network/process tiles react
4. `space` pauses sampling (header shows ⏸ PAUSED), `space` again resumes
5. Resize the terminal — layout should reflow; below 80×24 a warning is shown
6. `Tab` cycles the selected tile (white border); arrow keys swap it with its
   neighbour; moving back restores the original arrangement
7. `q` or `Esc` quits cleanly

## Screenshot
The README image (`docs/screenshot.png`) is a real terminal capture of qtop
running on this machine. A generated variant is also available — it renders
the actual tiles off-screen and converts the ANSI frame to an image:
```sh
npm run screenshot                                   # writes docs/screenshot.svg
npm run screenshot:sepia                             # writes docs/screenshot-sepia.svg
rsvg-convert --zoom=2 -o docs/screenshot-sepia.png docs/screenshot-sepia.svg   # brew install librsvg
```

## Release
Tagged releases live at https://github.com/mehfuzh/qtop/releases.
To cut a new one: bump `version` in `package.json`, update `QTOP_VERSION`'s
default in `install.sh`, then `git tag -a vX.Y.Z -m … && git push origin vX.Y.Z`
and `gh release create vX.Y.Z`.

## Contributing
Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for setup,
testing expectations, and pull request guidelines.

## License
[MIT](LICENSE) © mehfuzh
