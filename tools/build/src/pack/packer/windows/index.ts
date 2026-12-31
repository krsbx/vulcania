import { readFile, rm, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { NtExecutable, NtExecutableResource } from "resedit";
import { Platform } from "../../enums.ts";
import { resolveSeaOutputPath } from "../../resolver.ts";
import { runtime } from "../../../../../shared/runtime.ts";
import {
  copyLibraries,
  copyWorkers,
  moveBinary,
  resolvePackageDir,
  runPackPipeline,
} from "../shared.ts";
import type { WindowsPackOptions } from "../types.ts";
import { patchIcon } from "./icons.ts";
import { patchExe, resolveWindowsMetadata } from "./metadata.ts";

/** PE optional header subsystem values */
const Subsystem = {
  /** GUI app — no console window is created */
  WindowsGui: 2,
  /** Console app — a console window opens on launch */
  WindowsCui: 3,
} as const;

/**
 * Packs a portable Windows folder:
 *
 *   <name>-win-<arch>/
 *   ├── <name>.exe   patched metadata, icon, GUI subsystem
 *   └── lib/         native libraries (resolved from the .exe)
 */
export async function pack(options: WindowsPackOptions): Promise<void> {
  await runPackPipeline(
    options,
    async (seaOptions, libraries) => {
      // Exe output path
      const seaOutputPath = resolveSeaOutputPath(seaOptions);

      // Bun already wrote the icon, version info and subsystem while
      // compiling (and its .exe layout can't be rewritten by resedit), so
      // only Node's output is patched here
      if (runtime === "node") {
        await patchNodeExe(options, seaOutputPath);
      }

      // <outputDir>/<name>-win-<arch>/<name>.exe
      const packageDir = resolvePackageDir(options);
      const binaryPath = resolve(packageDir, basename(seaOutputPath));

      // Start from a clean folder (`force`: no-op when missing)
      await rm(packageDir, { recursive: true, force: true });
      await moveBinary(seaOutputPath, binaryPath);

      // Libraries go to <packageDir>/lib (resolved from the .exe path)
      if (options.libraryDir) {
        await copyLibraries({
          libraryDir: options.libraryDir,
          platform: Platform.Windows,
          binaryPath,
          libraries,
        });
      }

      // Minified workers go to <packageDir>/workers
      await copyWorkers({
        workersDir: resolve(options.outputDir, "workers"),
        platform: Platform.Windows,
        binaryPath,
      });
    },
    // Applied at compile time by the Bun backend
    { windows: resolveWindowsMetadata(options) }
  );
}

/** Icon, version info and subsystem for a Node SEA .exe (via resedit) */
async function patchNodeExe(
  options: WindowsPackOptions,
  output: string
): Promise<void> {
  const data = await readFile(output);
  const exe = NtExecutable.from(data, { ignoreCert: true });
  const res = NtExecutableResource.from(exe);

  // Hide the console window unless explicitly requested
  exe.newHeader.optionalHeader.subsystem = options.console
    ? Subsystem.WindowsCui
    : Subsystem.WindowsGui;

  // Patch metadata
  await patchExe({ ...options, resource: res });

  // Replace icons
  await patchIcon({ icon: options.icon, resource: res });

  res.outputResource(exe);

  // Write new patched .exe file
  await writeFile(output, Buffer.from(exe.generate()));
}
