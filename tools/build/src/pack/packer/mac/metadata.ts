import { writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { Plist } from "../../platform/index.ts";
import type { MacPackOptions } from "../types";

export interface WriteMetadataOptions extends MacPackOptions {
  /** Absolute path to the `<displayName>.app` directory */
  appDir: string;
  /**
   * Build number (CFBundleVersion). Must increase with every build you ship.
   * Defaults to `version`.
   */
  buildNumber?: string;
}

export async function writeMetadata(
  options: WriteMetadataOptions
): Promise<void> {
  const plist = new Plist({
    // --- Required: identity & launch ---
    // Name of the binary inside Contents/MacOS (must match the file exactly)
    CFBundleExecutable: options.name,
    // Reverse-DNS unique ID, e.g. com.krsbx.vulcania
    CFBundleIdentifier: options.bundleId,
    // Short name (≤15 chars recommended), used in menu bar / Activity Monitor
    CFBundleName: options.displayName,
    // Name shown in Finder / Dock
    CFBundleDisplayName: options.displayName,
    // "APPL" marks this bundle as an application
    CFBundlePackageType: "APPL",
    // Signature is legacy; "????" is the conventional placeholder
    CFBundleSignature: "????",
    // Version of the Info.plist format itself — always "6.0"
    CFBundleInfoDictionaryVersion: "6.0",
    CFBundleDevelopmentRegion: "en",

    // --- Versioning ---
    // User-facing marketing version, e.g. 1.2.3
    CFBundleShortVersionString: options.version,
    // Build number; monotonic, used by macOS to compare builds
    CFBundleVersion: options.buildNumber ?? options.version,

    // --- Icon ---
    // File name (without path) of an .icns inside Contents/Resources
    CFBundleIconFile: basename(options.icon),

    // --- System requirements & behaviour ---
    LSMinimumSystemVersion: options.minimumSystemVersion ?? "11.0",
    // Retina support
    NSHighResolutionCapable: true,
    // false = shows in Dock with a menu bar; true = background/agent app
    LSUIElement: false,
    // Opt in to automatic dark-mode support
    NSRequiresAquaSystemAppearance: false,
    // Lets dual-GPU Macs stay on the integrated GPU (better battery life)
    NSSupportsAutomaticGraphicsSwitching: true,

    // --- Optional ---
    ...(options.author && {
      NSHumanReadableCopyright: `Copyright © ${new Date().getFullYear()} ${options.author}`,
    }),
    ...(options.category && {
      LSApplicationCategoryType: options.category,
    }),
  });

  await writeFile(
    resolve(options.appDir, "Contents", "Info.plist"),
    plist.toString()
  );
}
