import { copyFile, mkdtemp, readdir, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { build as tsdown } from "tsdown";
import { resolveOutputPath } from "../resolver.ts";
import type { SeaOptions } from "../types.ts";
import { resolveArch, resolveNodeSeaPlatform } from "./resolver.ts";

/**
 * On a Windows host @tsdown/exe extracts Node's .zip with `tar`, expecting
 * Windows' own bsdtar (System32\tar.exe). In Git Bash / MSYS shells GNU tar
 * comes first in PATH, reads `C:\...` as a remote host and fails. Put
 * System32 first while tsdown runs; returns a function restoring PATH.
 */
function preferWindowsTar(): () => void {
  if (process.platform !== "win32") return () => {};

  const original = process.env.PATH;
  const system32 = path.join(
    process.env.SystemRoot ?? "C:\\Windows",
    "System32"
  );

  process.env.PATH = `${system32}${path.delimiter}${original ?? ""}`;

  return () => {
    if (original === undefined) delete process.env.PATH;
    else process.env.PATH = original;
  };
}

/**
 * Builds a Node.js single executable from the already-bundled file using
 * tsdown's `exe` option. tsdown downloads (checksum-verified) and caches the
 * Node binary for the target, so this cross-compiles from any host, and
 * ad-hoc signs macOS output when running on macOS.
 */
export async function sea(options: SeaOptions): Promise<void> {
  const output = resolveOutputPath(options);

  // tsdown always deletes `exe.outDir` before building (even with
  // `clean: false`), so it must never point at the user's output folder.
  // Build everything in a throwaway temp dir and move the binary out.
  const tmp = await mkdtemp(path.join(tmpdir(), "vulcania-sea-"));
  const exeDir = path.join(tmp, "exe");

  const restorePath = preferWindowsTar();

  try {
    // bundle.js is already bundled, transpiled and minified, so this pass
    // only wraps it into an executable. tsdown's defaults cover the rest
    // (esm, node platform, no dts / code splitting / sourcemap with `exe`).
    await tsdown({
      // Don't pick up a tsdown config from the user's project
      config: false,
      entry: { [options.executableName]: options.bundlePath },
      // Rebundled js goes here; kept in the temp dir with the exe
      outDir: path.join(tmp, "js"),
      report: false,
      exe: {
        outDir: exeDir,
        fileName: options.executableName,
        seaConfig: {
          // node:ffi prints an ExperimentalWarning on every launch.
          // Code cache / snapshot stay off (default): they only load on the
          // platform that built them, which breaks cross-compiled output.
          execArgv: ["--disable-warning=ExperimentalWarning"],
        },
        targets: [
          {
            platform: resolveNodeSeaPlatform(options.platform),
            arch: resolveArch(options.platform, options.architecture),
            // Embed the same Node the user builds (and tests) with
            nodeVersion: process.versions.node,
          },
        ],
      },
    });

    // tsdown names it `<name>-<platform>-<arch>[.exe]`; the packers expect
    // the plain `resolveOutputPath` name.
    const [binary, ...rest] = await readdir(exeDir);

    if (!binary || rest.length) {
      throw new Error(
        `Expected one executable from tsdown, found: ${[binary, ...rest].join(", ") || "none"}`
      );
    }

    await rename(path.join(exeDir, binary), output).catch(async (error) => {
      // rename fails across devices (temp dir on another volume)
      if (error.code !== "EXDEV") throw error;

      await copyFile(path.join(exeDir, binary), output);
    });
  } finally {
    restorePath();
    await rm(tmp, { recursive: true, force: true });
  }
}
