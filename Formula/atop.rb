class Atop < Formula
  desc "Atop — an agentic process monitor: tiled system monitor TUI with live AI-agent sessions"
  homepage "https://github.com/mehfuzh/atop"
  url "https://github.com/mehfuzh/atop/archive/refs/tags/v0.2.0.tar.gz"
  sha256 "d0f33d5d8a457c1645cba9528b243d7e475cae63cc982061cea322baec415836"
  license "MIT"

  # Node ships npm; everything else (ink, react, cli-boxes,
  # systeminformation and their transitive deps) is bundled below.
  depends_on "node"

  # homebrew-core's atop (Advanced TOP) installs the same `atop` binary
  conflicts_with "atop", because: "both install an `atop` executable"

  def caveats
    <<~EOS
      This atop is the agentic process monitor (github.com/mehfuzh/atop),
      not the classic Advanced TOP monitor. On Linux the distro may also
      ship /usr/bin/atop; whichever comes first on your PATH wins. To keep
      both, alias this one, e.g.:
        echo 'alias agenttop="#{opt_bin}/atop"' >> ~/.zshrc
    EOS
  end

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
    bin.install_symlink libexec/"dist/index.js" => "atop"
  end

  test do
    # atop is a full-screen TUI (no --version flag in 0.2.0); launch it in a
    # pseudo-terminal and check for its startup line, then stop it.
    require "pty"
    require "io/console"
    require "timeout"
    output = +""
    PTY.spawn(bin/"atop") do |r, _w, pid|
      # a fresh PTY has a 0x0 window; atop refuses terminals under 80x24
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
