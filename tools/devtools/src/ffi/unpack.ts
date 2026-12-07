import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * On Windows, Windows' own bsdtar (System32\tar.exe, Windows 10+), called by
 * full path: Git Bash / MSYS put GNU tar first in PATH, which can't read
 * .zip and takes `C:\...` for a remote host. bsdtar reads .zip as well as
 * tarballs and overwrites existing files.
 */
function getTarExecutable(): string {
  if (process.platform !== "win32") return "tar";

  return join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe");
}

export async function unpack(
  archivePath: string,
  destDir: string
): Promise<void> {
  const lower = archivePath.toLowerCase();

  // execFile rejects on a non-zero exit code, so a failed extraction surfaces
  if (lower.endsWith(".zip")) {
    // Not Expand-Archive on Windows: with -Force it fails on Windows
    // PowerShell 5.1 ("Cannot find an overload for ExtractToDirectory")
    if (process.platform === "win32") {
      await execFileAsync(getTarExecutable(), ["-xf", archivePath, "-C", destDir]);
    } else {
      await execFileAsync("unzip", ["-o", archivePath, "-d", destDir]);
    }
    return;
  }

  if ([".tar.gz", ".tgz"].some((ext) => lower.endsWith(ext))) {
    await execFileAsync(getTarExecutable(), ["-xzf", archivePath, "-C", destDir]);
    return;
  }

  if (lower.endsWith(".tar")) {
    await execFileAsync(getTarExecutable(), ["-xf", archivePath, "-C", destDir]);
    return;
  }

  throw new Error(`unsupported archive format: ${archivePath}`);
}
