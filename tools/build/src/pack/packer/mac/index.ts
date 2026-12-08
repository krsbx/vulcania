import { copyFile, mkdir, rm } from "node:fs/promises";
import { basename, extname, resolve } from "node:path";
import { Platform } from "../../enums.ts";
import { resolveSeaOutputPath } from "../../resolver.ts";
import { execFileAsync } from "../../runtime.ts";
import {
  copyLibraries,
  copyWorkers,
  moveBinary,
  resolvePackageDir,
  runPackPipeline,
} from "../shared.ts";
import type { MacPackOptions } from "../types.ts";
import { writeMetadata } from "./metadata.ts";

export async function pack(options: MacPackOptions): Promise<void> {
  await runPackPipeline(options, async (seaOptions, libraries) => {
    // Binary output path
    const seaOutputPath = resolveSeaOutputPath(seaOptions);
    // <outputDir>/<name>-darwin-<arch>/<displayName>.app — the folder keeps
    // builds apart, the .app keeps the name users see in Finder
    const packageDir = resolvePackageDir(options);
    const appDir = resolve(packageDir, `${options.displayName}.app`);
    const macOsDir = resolve(appDir, "Contents/MacOS");
    const resourcesDir = resolve(appDir, "Contents/Resources");
    // Must match CFBundleExecutable in Info.plist
    const binaryPath = resolve(macOsDir, options.name);

    if (extname(options.icon).toLowerCase() !== ".icns") {
      throw new Error("MacOS only supports .icns icon!");
    }

    // Start from a clean folder (`force`: no-op when missing)
    await rm(packageDir, { recursive: true, force: true });

    // Create .app structure and move the sea build into it
    await mkdir(resourcesDir, { recursive: true });
    await moveBinary(seaOutputPath, binaryPath);

    // Icon, named to match CFBundleIconFile in Info.plist
    await copyFile(
      options.icon,
      resolve(resourcesDir, basename(options.icon))
    );

    // Write metadata
    await writeMetadata({ ...options, appDir });

    // Libraries go to Contents/Resources/lib (resolved from the binary path)
    if (options.libraryDir) {
      await copyLibraries({
        libraryDir: options.libraryDir,
        platform: Platform.MacOS,
        binaryPath,
        libraries,
      });
    }

    // Minified workers go to Contents/Resources/workers
    await copyWorkers({
      workersDir: resolve(options.outputDir, "workers"),
      platform: Platform.MacOS,
      binaryPath,
    });

    // Sign the whole bundle last so the signature covers Info.plist, the
    // icon and the libraries. Ad-hoc ("-") is enough to run locally; use a
    // Developer ID identity for distribution.
    if (options.platform === Platform.MacOS && process.platform === "darwin") {
      await execFileAsync("codesign", [
        "--force",
        "--deep",
        "--sign",
        "-",
        appDir,
      ]);
    }
  });
}
