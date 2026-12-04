class Hivemon < Formula
  desc "Hivemon — an agentic process monitor: tiled system monitor TUI with live AI-agent sessions"
  homepage "https://github.com/mehfuzh/hivemon"
  url "https://github.com/mehfuzh/hivemon/archive/refs/tags/v0.2.0.tar.gz"
  sha256 "d0f33d5d8a457c1645cba9528b243d7e475cae63cc982061cea322baec415836"
  license "MIT"

  # Node ships npm; everything else (ink, react, cli-boxes,
  # systeminformation and their transitive deps) is bundled below.
  depends_on "node"

  def install
    # npm ci installs every locked package (dev tools included) exactly as
    # pinned in package-lock.json — reproducible, no network-side drift.
    system "npm", "ci", "--no-fund", "--no-audit"
    system "npm", "run", "build"
    # drop the build-only packages, keep the full runtime dependency tree
    system "npm", "prune", "--omit=dev", "--no-fund", "--no-audit"
    # fail loudly if any runtime dependency is missing from the bundle
    system "node", "-e", <<~JS
      const deps = Object.keys(require("./package.json").dependencies);
      const missing = deps.filter((d) => {
        try { require.resolve(d); return false; } catch { return true; }
      });
      if (missing.length) {
        console.error("missing runtime dependencies: " + missing.join(", "));
        process.exit(1);
      }
    JS
    # keep package.json + node_modules beside dist/: version.ts reads
    # package.json at runtime and the TUI imports its deps from node_modules
    libexec.install Dir["*"]
    chmod 0755, libexec/"dist/index.js"
    bin.install_symlink libexec/"dist/index.js" => "hivemon"
  end

  def caveats
    <<~EOS
      hivemon discovers running claude/opencode/docent sessions with zero
      configuration. For richer Claude Code telemetry (cost, commits/PRs),
      add this to the shell you run claude from (e.g. ~/.zshrc):

        export CLAUDE_CODE_ENABLE_TELEMETRY=1
        export OTEL_METRICS_EXPORTER=otlp OTEL_LOGS_EXPORTER=otlp
        export OTEL_EXPORTER_OTLP_PROTOCOL=http/json
        export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318
        export OTEL_METRIC_EXPORT_INTERVAL=10000

      hivemon listens on loopback OTLP/JSON (port 4318, override with
      HIVEMON_OTLP_PORT). The Agents tile shows the same snippet until
      it is configured.
    EOS
  end

  test do
    # hivemon is a full-screen TUI; launch it in a pseudo-terminal and check
    # for its startup line, then stop it.
    require "pty"
    require "io/console"
    require "timeout"
    output = +""
    PTY.spawn(bin/"hivemon") do |r, _w, pid|
      # a fresh PTY has a 0x0 window; hivemon refuses terminals under 80x24
      r.winsize = [30, 100]
      begin
        Timeout.timeout(30) do
          loop do
            output << r.readpartial(4096)
            break if output.include?("collecting stats")
          end
        end
      rescue Errno::EIO, EOFError, Timeout::Error
        # child exited or stopped producing output; assert on what we got
      ensure
        begin
          Process.kill("TERM", pid)
          Process.wait(pid)
        rescue Errno::ESRCH, Errno::ECHILD
          # already gone
        end
      end
    end
    assert_match "collecting stats", output
  end
end
