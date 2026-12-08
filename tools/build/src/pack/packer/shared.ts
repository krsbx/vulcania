import { existsSync } from "node:fs";
import {
  chmod,
  copyFile,
  mkdir,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { basename, dirname, isAbsolute, relative, resolve } from "node:path";
import { bundle } from "../bundler/index.ts";
import { detectLibraries } from "../bundler/libraries.ts";
import { Library, type Platform } from "../enums.ts";
import {
  resolveLibraryFileName,
  resolveRelativeLibraryDir,
  resolveRelativeWorkerDir,
  resolveTargetArchitecture,
} from "../resolver.ts";
import { sea } from "../sea/index.ts";
import { resolveNodeSeaPlatform } from "../sea/resolver.ts";
import type { SeaOptions } from "../types.ts";
import type { PackOptions } from "./types.ts";

type PlatformPackOptions = PackOptions & {
  platform: Platform;
};

export async function runPackPipeline(
  options: PlatformPackOptions,
  fn: (
    options: SeaOptions,
    /** Libraries the app needs: `options.libraries`, or detected */
    libraries: Library[]
  ) => void | Promise<void>,
  /** Platform-specific SEA options, e.g. Windows metadata for Bun */
  extraSeaOptions: Partial<SeaOptions> = {}
): Promise<void> {
  const bundlePath = resolve(options.outputDir, "bundle.js");

  try {
    // Bundle to SEA compatible files
    await bundle(options.entryPoint, options.outputDir, {
      name: options.displayName,
      version: options.version,
      identifier: options.bundleId,
    });

    const libraries = resolveLibraries(
      options,
      await readFile(bundlePath, "utf8")
    );

    const seaOptions: SeaOptions = {
      bundlePath: bundlePath,
      platform: options.platform,
      outputDir: options.outputDir,
      executableName: options.name,
      architecture: options.architecture,
      ...extraSeaOptions,
    };

    // Pack it to SEA
    await sea(seaOptions);

    // Finishing touch for platform specific
    await fn(seaOptions, libraries);
  } finally {
    // Remove old bundle.js and staged workers
    await rm(bundlePath);
    await rm(resolve(options.outputDir, "workers"), {
      recursive: true,
      force: true,
    });
  }
}

/**
 * The libraries to ship: `options.libraries` when given (SDL3 always
 * added), otherwise the ones the bundle calls.
 */
function resolveLibraries(options: PackOptions, code: string): Library[] {
  const libraries = options.libraries
    ? [...new Set([Library.SDL3, ...options.libraries])]
    : detectLibraries(code);

  console.log(
    `Libraries: ${libraries.join(", ")} (${options.libraries ? "from options" : "detected from the bundle"})`
  );

  return libraries;
}

/**
 * One folder per build: `<outputDir>/<name>-<platform>-<arch>`, using
 * nodejs.org naming (darwin / linux / win). Everything a packer writes goes
 * inside it, so wiping it never touches other files in `outputDir`.
 */
export function resolvePackageDir(options: PlatformPackOptions): string {
  const platform = resolveNodeSeaPlatform(options.platform);
  const arch = resolveTargetArchitecture(options.platform, options.architecture);

  return resolve(options.outputDir, `${options.name}-${platform}-${arch}`);
}

/**
 * Moves the SEA binary from `output` to `binaryPath`, creating its folder.
 * `output` (<outputDir>/<name>) is removed so only the package remains.
 */
export async function moveBinary(
  output: string,
  binaryPath: string
): Promise<void> {
  await mkdir(dirname(binaryPath), { recursive: true });
  await copyFile(output, binaryPath);
  await rm(output);
  await chmod(binaryPath, 0o755);
}

interface CopyLibrariesOptions {
  /** FFI path to copy */
  libraryDir: string;
  /** Platform to know the ffi file names and library location */
  platform: Platform;
  /**
   * Path of the packed binary itself — `LibraryRelativeDir` is resolved
   * from it, the same way bundler/inject.ts resolves from `process.execPath`:
   * - Windows: `<dir>/<name>.exe` (→ `<dir>/lib`)
   * - Linux: `<dir>/<name>` (→ `<dir>/lib`)
   * - macOS: `<App>.app/Contents/MacOS/<name>`
   *   (→ `<App>.app/Contents/Resources/lib`)
   */
  binaryPath: string;
  /** Libraries to copy; anything else in `libraryDir` is left out */
  libraries: Library[];
}

/** `true` when `child` is `parent` or lives inside it */
function isWithin(parent: string, child: string): boolean {
  const rel = relative(parent, child);

  return !rel.startsWith("..") && !isAbsolute(rel);
}

export async function copyLibraries(
  options: CopyLibrariesOptions
): Promise<void> {
  const libraryDir = resolve(options.libraryDir);
  const libOutputDir = resolve(
    options.binaryPath,
    resolveRelativeLibraryDir(options.platform)
  );

  // The destination is wiped before copying. Refuse when that would delete the source libraries or the build output itself.
  if (isWithin(libOutputDir, libraryDir)) {
    throw new Error(
      `Library output (${libOutputDir}) would overwrite the library source (${libraryDir}).`
    );
  }

  if (isWithin(libOutputDir, resolve(options.binaryPath))) {
    throw new Error(
      `Library output (${libOutputDir}) resolves to a parent of ${options.binaryPath}; refusing to delete it.`
    );
  }

  // SDL3 Shadercross is a dev-time tool, never shipped
  const libraries = options.libraries.map((lib) =>
    lib === Library.SDL3Shadercross
      ? null
      : resolveLibraryFileName(lib, options.platform)
  );

  // `force` makes this a no-op when the folder doesn't exist
  await rm(libOutputDir, { recursive: true, force: true });

  await mkdir(libOutputDir, { recursive: true });

  const missingLibraries: string[] = [];

  await Promise.all(
    libraries.map(async (lib) => {
      if (!lib) return;

      const libPath = resolve(libraryDir, lib);

      if (!existsSync(libPath)) {
        missingLibraries.push(lib);
        return;
      }

      await copyFile(libPath, resolve(libOutputDir, lib));
    })
  );

  if (missingLibraries.length > 0) {
    console.warn(
      `[WARNING] Missing: ${missingLibraries.join(", ")}. Application might not run as expected.`
    );
  }

  await writeThirdPartyLicenses(
    libraryDir,
    // Next to the lib folder: Contents/Resources on macOS, the package
    // folder on Linux / Windows
    dirname(libOutputDir),
    options.libraries.filter((lib) => lib !== Library.SDL3Shadercross)
  );
}

interface CopyWorkersOptions {
  /** Staged minified workers directory from `bundle()` */
  workersDir: string;
  platform: Platform;
  binaryPath: string;
}

export async function copyWorkers(options: CopyWorkersOptions): Promise<void> {
  const workersDir = resolve(options.workersDir);
  if (!existsSync(workersDir)) return;

  const files = await readdir(workersDir);
  if (files.length === 0) return;

  const workersOutputDir = resolve(
    options.binaryPath,
    resolveRelativeWorkerDir(options.platform)
  );

  await rm(workersOutputDir, { recursive: true, force: true });
  await mkdir(workersOutputDir, { recursive: true });

  await Promise.all(
    files.map((file) =>
      copyFile(resolve(workersDir, file), resolve(workersOutputDir, file))
    )
  );
}

/**
 * Merges the `<lib>-THIRD-PARTY-LICENSES.md` shipped next to each library
 * (in every vulcania release archive) into one THIRD-PARTY-LICENSES.md in
 * the package. Most of what's compiled into the SDL libraries is BSD / MIT
 * / FreeType licensed, which requires these notices to travel with the app.
 */
async function writeThirdPartyLicenses(
  libraryDir: string,
  outputDir: string,
  libraries: Library[]
): Promise<void> {
  const sections: string[] = [];
  const missingLicenses: string[] = [];

  for (const lib of libraries) {
    const file = resolve(libraryDir, `${lib}-THIRD-PARTY-LICENSES.md`);

    if (!existsSync(file)) {
      missingLicenses.push(basename(file));
      continue;
    }

    sections.push((await readFile(file, "utf8")).trim());
  }

  if (missingLicenses.length > 0) {
    console.warn(
      `[WARNING] No licence file for: ${missingLicenses.join(", ")}. Re-download the ` +
        "libraries from a release that includes them, or add the notices yourself."
    );
  }

  if (sections.length === 0) return;

  const header =
    "# Third-party licenses\n\n" +
    "This app ships these native libraries. Their licences, and those of " +
    "everything compiled into them, follow.\n";

  await writeFile(
    resolve(outputDir, "THIRD-PARTY-LICENSES.md"),
    [header, ...sections].join("\n\n---\n\n") + "\n"
  );
}
