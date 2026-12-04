import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** Does this process export Claude Code telemetry (so its telemetry row,
 *  not a discovered pid row, should represent it)? macOS: `ps -wwE` prints
 *  the environment after the command; Linux: /proc/<pid>/environ. */
export async function agentExportsTelemetry(pid: number): Promise<boolean> {
  try {
    if (process.platform === 'darwin') {
      const { stdout } = await execFileAsync('ps', ['-wwE', '-o', 'command=', '-p', String(pid)]);
      return /(^|\s)CLAUDE_CODE_ENABLE_TELEMETRY=1(\s|$)/.test(stdout);
    }
    const env = await readFile(`/proc/${pid}/environ`, 'utf8');
    return env.split('\0').includes('CLAUDE_CODE_ENABLE_TELEMETRY=1');
  } catch {
    return false;
  }
}
