import { delimiter, join } from "node:path";

/**
 * On a Windows host @tsdown/exe extracts Node's .zip with `tar`, expecting
 * Windows' own bsdtar (System32\tar.exe). In Git Bash / MSYS shells GNU tar
 * comes first in PATH, reads `C:\...` as a remote host and fails. Put
 * System32 first while it runs; returns a function restoring PATH.
 */
export function preferWindowsTar(): () => void {
  if (process.platform !== "win32") return () => {};

  const original = process.env.PATH;
  const system32 = join(
    process.env.SystemRoot ?? "C:\\Windows",
    "System32"
  );

  process.env.PATH = `${system32}${delimiter}${original ?? ""}`;

  return () => {
    if (original === undefined) delete process.env.PATH;
    else process.env.PATH = original;
  };
}
