import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

/**
 * On Windows, Windows' own bsdtar (System32\tar.exe, Windows 10+), called by
 * full path: Git Bash / MSYS put GNU tar first in PATH, which can't read
 * .zip and takes `C:\...` for a remote host. bsdtar reads .zip as well as
 * tarballs and overwrites existing files.
 */
function tar(): string {
  if (process.platform !== "win32") return "tar";

  return join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe");
}

export async function unpack(src: string, dest: string): Promise<void> {
  const lower = src.toLowerCase();

  // execFile rejects on a non-zero exit code, so a failed extraction surfaces
  if (lower.endsWith(".zip")) {
    // Not Expand-Archive on Windows: with -Force it fails on Windows
    // PowerShell 5.1 ("Cannot find an overload for ExtractToDirectory")
    if (process.platform === "win32") {
      await run(tar(), ["-xf", src, "-C", dest]);
    } else {
      await run("unzip", ["-o", src, "-d", dest]);
    }
    return;
  }

  if ([".tar.gz", ".tgz"].some((ext) => lower.endsWith(ext))) {
    await run(tar(), ["-xzf", src, "-C", dest]);
    return;
  }

  if (lower.endsWith(".tar")) {
    await run(tar(), ["-xf", src, "-C", dest]);
    return;
  }

  throw new Error(`unsupported archive format: ${src}`);
}
