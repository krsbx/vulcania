import { copyFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { Platform } from "../../enums.ts";
import { resolveOutputPath } from "../../resolver.ts";
import { execa } from "../../runtime.ts";
import { copyLibraries, packFactories } from "../shared.ts";
import type { MacPackOptions } from "../types.ts";
import { writeMetadata } from "./metadata.ts";

export async function pack(options: MacPackOptions): Promise<void> {
  await packFactories(options, async (seaOptions) => {
    // Binary output path
    const output = resolveOutputPath(seaOptions);
    const appDir = path.resolve(
      options.outputDir,
      `${options.displayName}.app`
    );
    const execPath = path.resolve(appDir, "Contents/MacOS");
    const resourcesPath = path.resolve(appDir, "Contents/Resources");
    // Must match CFBundleExecutable in Info.plist
    const binaryPath = path.resolve(execPath, options.name);

    if (path.extname(options.icon).toLowerCase() !== ".icns") {
      throw new Error("MacOS only supports .icns icon!");
    }

    // Delete .app directory if exists (`force`: no-op when missing).
    // Not `exists` from node:fs/promises — that's Bun-only.
    await rm(appDir, { recursive: true, force: true });

    // Create .app structure
    await mkdir(execPath, { recursive: true });
    await mkdir(resourcesPath, { recursive: true });

    // Move sea build into the bundle
    await copyFile(output, binaryPath);
    await rm(output);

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
      });
    }

    // Sign the whole bundle last so the signature covers Info.plist, the
    // icon and the libraries. Ad-hoc ("-") is enough to run locally; use a
    // Developer ID identity for distribution.
    if (options.platform === Platform.MacOS && process.platform === "darwin") {
      await execa(`codesign --force --deep --sign - ${JSON.stringify(appDir)}`);
    }
  });
}
