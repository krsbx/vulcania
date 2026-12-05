import { copyFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { Platform } from "../../enums.ts";
import { resolveOutputPath } from "../../resolver.ts";
import { execFileAsync } from "../../runtime.ts";
import {
  copyLibraries,
  moveBinary,
  packFactories,
  resolvePackageDir,
} from "../shared.ts";
import type { MacPackOptions } from "../types.ts";
import { writeMetadata } from "./metadata.ts";

export async function pack(options: MacPackOptions): Promise<void> {
  await packFactories(options, async (seaOptions, libraries) => {
    // Binary output path
    const output = resolveOutputPath(seaOptions);
    // <outputDir>/<name>-darwin-<arch>/<displayName>.app — the folder keeps
    // builds apart, the .app keeps the name users see in Finder
    const packageDir = resolvePackageDir(options);
    const appDir = path.resolve(packageDir, `${options.displayName}.app`);
    const execPath = path.resolve(appDir, "Contents/MacOS");
    const resourcesPath = path.resolve(appDir, "Contents/Resources");
    // Must match CFBundleExecutable in Info.plist
    const binaryPath = path.resolve(execPath, options.name);

    if (path.extname(options.icon).toLowerCase() !== ".icns") {
      throw new Error("MacOS only supports .icns icon!");
    }

    // Start from a clean folder (`force`: no-op when missing)
    await rm(packageDir, { recursive: true, force: true });

    // Create .app structure and move the sea build into it
    await mkdir(resourcesPath, { recursive: true });
    await moveBinary(output, binaryPath);

    // Icon, named to match CFBundleIconFile in Info.plist
    await copyFile(
      options.icon,
      path.resolve(resourcesPath, path.basename(options.icon))
    );

    // Write metadata
    await writeMetadata({ ...options, appDir });

    // Libraries go to Contents/Resources/lib (resolved from the binary path)
    if (options.libraryDir) {
      await copyLibraries({
        libraryDir: options.libraryDir,
        platform: Platform.MacOS,
        outputDir: binaryPath,
        libraries,
      });
    }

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
