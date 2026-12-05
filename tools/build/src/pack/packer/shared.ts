import { existsSync } from "node:fs";
import { copyFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { bundle } from "../bundler/index.ts";
import { Library, type Platform } from "../enums.ts";
import { resolveLibraryFileName, resolveLibraryPath } from "../resolver.ts";
import { sea } from "../sea/index.ts";
import type { SeaOptions } from "../types.ts";
import type { PackOptions } from "./types.ts";

type PackFactoriesOptions = PackOptions & {
  platform: Platform;
};

export async function packFactories(
  options: PackFactoriesOptions,
  fn: (options: SeaOptions) => void | Promise<void>
): Promise<void> {
  const bundlePath = path.resolve(options.outputDir, "bundle.js");

  // Bundle to SEA compatible files
  await bundle(options.entryPoint, options.outputDir, {
    name: options.displayName,
    version: options.version,
    identifier: options.bundleId,
  });

  const seaOptions: SeaOptions = {
    bundlePath: bundlePath,
    platform: options.platform,
    outputDir: options.outputDir,
    executableName: options.name,
    architecture: options.architecture,
  };

  // Pack it to SEA
  await sea(seaOptions);

  // Finishing touch for platform specific
  await fn(seaOptions);

  // Remove old bundle.js files
  await rm(bundlePath);
}

interface CopyLibrariesOptions {
  /** FFI path to copy */
  libraryDir: string;
  /** Platform to know the ffi file names and library location */
  platform: Platform;
  /**
   * Path of the packed binary itself — `LibraryPathResolution` is resolved
   * from it, the same way bundler/inject.ts resolves from `process.execPath`:
   * - Windows: `<dir>/<name>.exe` (→ `<dir>/lib`)
   * - Linux: `<dir>/<name>` (→ `<dir>/lib`)
   * - macOS: `<App>.app/Contents/MacOS/<name>`
   *   (→ `<App>.app/Contents/Resources/lib`)
   */
  outputDir: string;
}

/** `true` when `child` is `parent` or lives inside it */
function isWithin(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);

  return !relative.startsWith("..") && !path.isAbsolute(relative);
}

export async function copyLibraries(
  options: CopyLibrariesOptions
): Promise<void> {
  const libraryDir = path.resolve(options.libraryDir);
  const outputDir = path.resolve(
    options.outputDir,
    resolveLibraryPath(options.platform)
  );

  // The destination is wiped before copying. Refuse when that would delete the source libraries or the build output itself.
  if (isWithin(outputDir, libraryDir)) {
    throw new Error(
      `Library output (${outputDir}) would overwrite the library source (${libraryDir}).`
    );
  }

  if (isWithin(outputDir, path.resolve(options.outputDir))) {
    throw new Error(
      `Library output (${outputDir}) resolves to a parent of ${options.outputDir}; refusing to delete it.`
    );
  }

  // Skip copying SDL3 Shadercross
  const libraries = Object.values(Library).map((lib) =>
    lib === Library.SDL3Shadercross
      ? null
      : resolveLibraryFileName(lib, options.platform)
  );

  // `force` makes this a no-op when the folder doesn't exist
  await rm(outputDir, { recursive: true, force: true });

  await mkdir(outputDir, { recursive: true });

  const missings: string[] = [];

  await Promise.all(
    libraries.map(async (lib) => {
      if (!lib) return;

      const libPath = path.resolve(libraryDir, lib);

      if (!existsSync(libPath)) {
        missings.push(lib);
        return;
      }

      await copyFile(libPath, path.resolve(outputDir, lib));
    })
  );

  if (missings.length > 0) {
    console.warn(
      `[WARNING] Missing: ${missings.join(", ")}. Application might not run as expected.`
    );
  }
}
