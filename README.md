# hivemon

**hivemon — an agentic process monitor.** A btop-like tiled system monitor for
your terminal that watches your machine *and* your AI agents in one view:
CPU, GPU, memory, network, disk and processes as interlocking hexagon
hives — plus a live **Agents** tile for every `claude`, `opencode` and
`docent` session on the box. Built with TypeScript, Ink, and
systeminformation.

hivemon (**hive** + **mon**itor) was previously called atop, and qtop
before that; it's one tool, one command: `hivemon`. The name is unclaimed
on npm, GitHub and Homebrew, so the package, repo, formula and binary all
share it — no `-tui` suffix, no aliases, and no clash with the distro's
Advanced TOP (`atop`) on Linux.

![hivemon screenshot](docs/screenshot.png)

The capture above is a fresh start: no agent has exported telemetry yet,
so the Agents tile (top-left, slot `1`) prints the exact `export` lines to
paste into the shell you run `claude` from. That snippet *is* the setup —
hivemon listens on loopback OTLP/JSON (`127.0.0.1:4318`), and the moment a
session exports, the snippet is replaced by one row per session: status
glyph, agent, session id, model, state and tokens. No exports? No
problem — hivemon still discovers running agents from
the process table and reads Claude's transcripts and opencode's local
server directly, so state and tokens fill in with zero configuration.

## Hive style
hivemon's style is a **hive**: every monitored unit is a hexagon **node**, packed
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
- **Agents** — live AI-agent sessions (claude, opencode, docent) from
  process discovery, native transcript/server reads, or their
  OpenTelemetry export: one row per session with a status glyph
  (`⬢` working, `⬡` idle, `✓` done, `!` blocked/needs you), model and tokens.
  The tile title rolls up the fleet — sessions, how many are blocked, total
  cost and commits/PRs created (`Agents · 2 sessions · 1 blocked · $2.46 ·
  2 commits · 1 PR`). Cost shows only when non-zero; commits/PRs come from
  Claude Code telemetry (`claude_code.commit.count` / `pull_request.count`).
  Model names are compacted to fit (`claude-sonnet-4-5-20250929` →
  `sonnet-4.5`); only genuinely long names get an ellipsis.
   Each known tool gets its own colour in color mode — claude magenta,
   docent cyan, opencode green (auto/mono collapses them like every slot).
   The rows themselves are the hive: each session's leading hexagon is
   filled while it's working (`⬢`), amber when blocked, hollow grey
   (`⬡`) when quiet.
  hivemon runs its own loopback OTLP/JSON receiver (port 4318, override
  with `HIVEMON_OTLP_PORT`) — no external collector needed. hivemon also scans
  local processes every few seconds, so every running `claude` (and
  `docent`/`opencode`) shows up as an idle row even without telemetry;
  tokens fill in once it exports. Helper processes (Claude's browser
  bridge, docent's daemon/workers) are ignored, and a session that exports
  telemetry is shown once, not twice.
  opencode rows go further: hivemon polls opencode's own local server
  (`GET /session/status`, port from its `--port` flag or 4096; override with
  `HIVEMON_OPENCODE_PORT`) so they show ⬢ working / ! blocked in real time —
  no telemetry needed. Auth-gated servers fall back to idle-only rows.
  claude rows likewise read Claude Code's own session transcripts
  (`~/.claude/projects/…/*.jsonl`, matched by the process's working
  directory), so state, tokens and model fill in without any telemetry
  setup. Telemetry, when configured, still takes over with its own richer
  session row.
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
Agents is tile #1 by default — sessions get the large top-left slot, CPU sits
mid-left.

## Install with Homebrew (macOS / Linux)
```sh
brew install mehfuzh/tap/hivemon
```
Builds from the tagged release with Homebrew's own Node — nothing else
needed. Installs `hivemon` on your PATH. Upgrade with `brew upgrade hivemon`,
remove with `brew uninstall hivemon`, sanity-check with
`brew test mehfuzh/tap/hivemon`.
After install, the formula appends the optional Claude Code telemetry
`export` snippet to your `~/.zshrc`/`~/.bashrc` automatically (it skips
if the exports are already there, and `HIVEMON_SETUP_TELEMETRY=no` opts
out; the snippet is also in the caveats, on `brew info hivemon`). No
telemetry, no problem — everything else works with zero configuration.
The formula lives in [`Formula/hivemon.rb`](Formula/hivemon.rb) and is published
through the [mehfuzh/homebrew-tap](https://github.com/mehfuzh/homebrew-tap)
tap. The `hivemon` name is unique — it doesn't clash with the distro's
Advanced TOP (`atop`) or anything else, on any platform.

## Install with npm
Requires Node.js 18+:
```sh
npm install -g hivemon
```
Installs the `hivemon` command — the package and the binary share the name.

## Install with curl (from the GitHub release)
Requires Node.js 18+ and npm. Downloads the release source, builds it, and
links the `hivemon` command globally:
```sh
curl -fsSL https://raw.githubusercontent.com/mehfuzh/hivemon/main/install.sh | bash
```
Pick a specific release with `HIVEMON_VERSION` (defaults to `v0.2.0`):
```sh
curl -fsSL https://raw.githubusercontent.com/mehfuzh/hivemon/main/install.sh | HIVEMON_VERSION=v0.2.0 bash
```
The installer also asks whether to enable **agent telemetry** for the Agents
tile — answering `y` appends the Claude Code OTLP exports to your `~/.zshrc`
(or `~/.bashrc`), only if they aren't there already. Pre-answer it with
`HIVEMON_TELEMETRY=yes` (or `no` to skip the prompt):
```sh
curl -fsSL https://raw.githubusercontent.com/mehfuzh/hivemon/main/install.sh | HIVEMON_TELEMETRY=yes bash
```
Then run `hivemon` from any terminal (at least 80×24). To uninstall: `npm unlink -g hivemon`.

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

In **auto** mode hivemon asks your terminal for its background colour (OSC 11),
falling back to `COLORFGBG` and then the macOS light/dark appearance, and
draws **monochrome** — only black, white and gray slots, no hues. Dark text
on a light terminal, light text on a dark one; node health is encoded by
intensity (grey healthy → white warning → bright critical on dark terminals).
Neither mode paints its own background, so your terminal's colour (sepia,
white, dark, solarized, …) shows through and every text slot stays readable
on it. Pick a mode explicitly at launch to
override:
```sh
hivemon --theme=color     # or: hivemon --theme color / hivemon -t color
HIVEMON_THEME=color hivemon
hivemon --theme=auto      # same as the default
```
Press `t` at runtime to switch modes (auto ↔ color), or `a` to re-detect the
terminal's background and re-sync the monochrome palette to it (switches
back to auto).

All colours are **terminal colour slots**: themes only name the terminal's 16
ANSI colours (`green`, `cyan`, `magenta`, `gray`, …) — never hex or RGB values —
so your terminal's palette decides how hivemon looks. The drawing code asks for a
semantic slot (`ok`, `warn`, `crit`, `rx`, `tx`, `brand`, or a tile name) and
`src/lib/theme.ts` maps it to a colour.

(The pre-rename `ATOP_*` and `QTOP_*` environment variables —
`ATOP_THEME`/`QTOP_THEME`, `ATOP_OTLP_PORT`/`QTOP_OTLP_PORT` and
`ATOP_OPENCODE_PORT`/`QTOP_OPENCODE_PORT` — still work as fallbacks.)

## Keys
- `q` / `Esc` / `Ctrl+C` — quit
- `space` — pause/resume sampling
- `t` — switch mode (auto ↔ color)
- `a` — re-sync the monochrome palette to the terminal's background
- `Tab` / `Shift+Tab` — select next/previous tile
- `Ctrl+1`…`Ctrl+7` (plain `1`…`7` also works) — turn the tile in that slot
  off/on; slot numbers are shown in the tile titles (`1·Agents …`). A hidden
  tile disappears entirely and its neighbours take over the space — e.g.
  hiding `4` (Disk) lets Network below grow into its room; press the number
  again to bring it back to its old slot. `f` turns the Processes tile back
  on automatically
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

## Launch as `hivemon`
Install the `bin` entry globally so you can type `hivemon` in any terminal:
```sh
npm run build
chmod +x dist/index.js
npm link
```
Then run `hivemon` from anywhere (needs a real terminal at least 80×24). The
link points at this folder's `dist/`, so after changing the source just
re-run `npm run build` — no relink needed. To remove the global command:
```sh
npm unlink -g hivemon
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
The README image (`docs/screenshot.png`) is generated from real system
metrics: the actual tiles are rendered off-screen (with a couple of
representative agent sessions in the Agents tile) and the ANSI frame is
converted to an image. A sepia variant is also available:
```sh
npm run screenshot                                   # writes docs/screenshot.svg
npm run screenshot:sepia                             # writes docs/screenshot-sepia.svg
rsvg-convert --zoom=2 -o docs/screenshot.png docs/screenshot.svg               # brew install librsvg
rsvg-convert --zoom=2 -o docs/screenshot-sepia.png docs/screenshot-sepia.svg
```

## Release
Tagged releases live at https://github.com/mehfuzh/hivemon/releases.
To cut a new one: bump `version` in `package.json`, update `HIVEMON_VERSION`'s
default in `install.sh`, commit, then push the tag:

```sh
git tag -a vX.Y.Z -m "vX.Y.Z" && git push origin vX.Y.Z
```

CI takes it from there (`.github/workflows/homebrew.yml`, macOS runner):
it checks the tag matches `package.json`, bumps `Formula/hivemon.rb`'s `url`
and `sha256` to the tag tarball, **builds the formula with Homebrew**
(`brew install --build-from-source` + `brew test`, all runtime deps
bundled), commits the bumped formula back to `main`, and creates the
GitHub release. It also pushes the formula to
[mehfuzh/homebrew-tap](https://github.com/mehfuzh/homebrew-tap) so
`brew upgrade hivemon` picks it up — that step needs the repo secret
`HOMEBREW_TAP_TOKEN` (a fine-grained PAT with Contents read/write on the
tap repo); without it the workflow warns and skips the tap push. The old
`atop`/`qtop` formulas and the `Aliases/atop` alias are removed from the
tap on publish. Ordinary pushes and PRs run typecheck + tests + build on macOS
and Linux via `.github/workflows/ci.yml`.

The npm package is published separately: `npm publish` (publishes
`hivemon`; runs the build via `prepack`; needs `npm login` once). Once a
release includes `--version`, the formula's PTY smoke test can shrink to
`assert_match version.to_s, shell_output("#{bin}/hivemon --version")`.

## Contributing
Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for setup,
testing expectations, and pull request guidelines.

## License
[MIT](LICENSE) © mehfuzh
