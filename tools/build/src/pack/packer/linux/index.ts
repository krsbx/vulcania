import { copyFile, rm } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { Platform } from "../../enums.ts";
import { resolveSeaOutputPath } from "../../resolver.ts";
import {
  copyLibraries,
  copyWorkers,
  moveBinary,
  resolvePackageDir,
  runPackPipeline,
} from "../shared.ts";
import type { LinuxPackOptions } from "../types.ts";
import { writeDesktop } from "./metadata.ts";
import { writeScripts } from "./scripts.ts";

const ICON_EXTENSIONS = [".png", ".svg"];

// Baked into file names and the install scripts
const SAFE_ID = /^[A-Za-z0-9._-]+$/;

/**
 * Packs a portable Linux folder:
 *
 *   <name>-linux-<arch>/
 *   ├── <name>                 SEA binary
 *   ├── lib/                   native libraries (resolved from the binary)
 *   ├── <bundleId>.png|svg     icon
 *   ├── <bundleId>.desktop     launches in place (Exec uses %k)
 *   ├── install.sh             per-user install: menu entry + icon
 *   └── uninstall.sh
 */
export async function pack(options: LinuxPackOptions): Promise<void> {
  const iconExt = extname(options.icon).toLowerCase();

  if (!ICON_EXTENSIONS.includes(iconExt)) {
    throw new Error("Linux only supports .png or .svg icon!");
  }

  for (const [key, value] of [
    ["name", options.name],
    ["bundleId", options.bundleId],
  ] as const) {
    if (!SAFE_ID.test(value)) {
      throw new Error(
        `Linux ${key} may only contain letters, digits, ".", "_" and "-": ${value}`
      );
    }
  }

  await runPackPipeline(options, async (seaOptions, libraries) => {
    // Binary output path
    const seaOutputPath = resolveSeaOutputPath(seaOptions);
    // <outputDir>/<name>-linux-<arch>/
    const packageDir = resolvePackageDir(options);
    const binaryPath = resolve(packageDir, options.name);

    // Start from a clean folder (`force`: no-op when missing)
    await rm(packageDir, { recursive: true, force: true });
    await moveBinary(seaOutputPath, binaryPath);

    // Icon, named after the app ID to match Icon= in the desktop entry
    await copyFile(
      options.icon,
      resolve(packageDir, `${options.bundleId}${iconExt}`)
    );

    await writeDesktop({ ...options, packageDir });

    await writeScripts({
      packageDir,
      name: options.name,
      bundleId: options.bundleId,
      displayName: options.displayName,
      iconExt,
    });

    // Libraries go to <packageDir>/lib (resolved from the binary path)
    if (options.libraryDir) {
      await copyLibraries({
        libraryDir: options.libraryDir,
        platform: Platform.Linux,
        binaryPath,
        libraries,
      });
    }

    // Minified workers go to <packageDir>/workers
    await copyWorkers({
      workersDir: resolve(options.outputDir, "workers"),
      platform: Platform.Linux,
      binaryPath,
    });
  });
}
