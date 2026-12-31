import { extname, resolve } from "node:path";
import { getHostArchitecture, getHostPlatform } from "../../../shared/host.ts";
import {
  Architecture,
  Library,
  LibraryRelativeDir,
  Platform,
  WorkerRelativeDir,
} from "./enums.ts";
import type { SeaOptions } from "./types.ts";

export { getHostArchitecture, getHostPlatform };

export function resolveTargetArchitecture(
  platform: Platform,
  architecture: Architecture | null | undefined
): Architecture {
  if (architecture === Architecture.ARM64) return Architecture.ARM64;
  if (architecture === Architecture.X64) return Architecture.X64;

  // Not specified: a native build matches the host; a cross build defaults
  // to x64, still the most common Windows/Linux machine.
  return platform === getHostPlatform() &&
    getHostArchitecture() === Architecture.ARM64
    ? Architecture.ARM64
    : Architecture.X64;
}

export function resolveRelativeLibraryDir(
  platform: Platform
): LibraryRelativeDir {
  switch (platform) {
    case Platform.Windows:
      return LibraryRelativeDir.Windows;

    case Platform.Linux:
      return LibraryRelativeDir.Linux;

    case Platform.MacOS:
      return LibraryRelativeDir.MacOS;

    default:
      throw new Error(`Unsupported platform: ${platform}!`);
  }
}

export function resolveRelativeWorkerDir(
  platform: Platform
): WorkerRelativeDir {
  switch (platform) {
    case Platform.Windows:
      return WorkerRelativeDir.Windows;

    case Platform.Linux:
      return WorkerRelativeDir.Linux;

    case Platform.MacOS:
      return WorkerRelativeDir.MacOS;

    default:
      throw new Error(`Unsupported platform: ${platform}!`);
  }
}

/**
 * Complete dylib filenames as shipped by the release archives, pinned to
 * `version.lock` (SDL3 3.4.18, image 3.4.8, ttf 3.2.2, mixer 3.2.4,
 * shadercross 1ff05be). macOS names are the built install names
 * (compat-version suffixed); Linux names are the SONAME symlinks the CI
 * re-creates next to the real versioned files; Windows are bare DLLs. A
 * version bump that changes a dylib's compat version MUST update this
 * table.
 */
const LIBRARY_FILE_NAMES: Record<Platform, Record<Library, string>> = {
  [Platform.MacOS]: {
    [Library.SDL3]: "libSDL3.0.dylib",
    [Library.SDL3Image]: "libSDL3_image.0.4.8.dylib",
    [Library.SDL3Mixer]: "libSDL3_mixer.0.2.4.dylib",
    [Library.SDL3Ttf]: "libSDL3_ttf.0.2.2.dylib",
    [Library.SDL3Shadercross]: "libSDL3_shadercross.dylib",
    [Library.VulcaniaVideo]: "libvulcania_video.dylib",
  },
  [Platform.Linux]: {
    [Library.SDL3]: "libSDL3.so.0",
    [Library.SDL3Image]: "libSDL3_image.so.0",
    [Library.SDL3Mixer]: "libSDL3_mixer.so.0",
    [Library.SDL3Ttf]: "libSDL3_ttf.so.0",
    [Library.SDL3Shadercross]: "libSDL3_shadercross.so.0",
    [Library.VulcaniaVideo]: "libvulcania_video.so",
  },
  [Platform.Windows]: {
    [Library.SDL3]: "SDL3.dll",
    [Library.SDL3Image]: "SDL3_image.dll",
    [Library.SDL3Mixer]: "SDL3_mixer.dll",
    [Library.SDL3Ttf]: "SDL3_ttf.dll",
    [Library.SDL3Shadercross]: "SDL3_shadercross.dll",
    [Library.VulcaniaVideo]: "vulcania_video.dll",
  },
};

export function resolveLibraryFileName(
  library: Library,
  platform: Platform
): string {
  const resolved = LIBRARY_FILE_NAMES[platform][library];

  if (!resolved) {
    throw new Error(`Unsupported platform: ${platform}!`);
  }

  return resolved;
}

export function resolveSeaOutputPath(options: SeaOptions): string {
  let output = options.executableName;

  if (options.platform === Platform.Windows) {
    if (extname(output) !== ".exe") {
      output += ".exe";
    }
  }

  if (options.outputDir) {
    output = resolve(options.outputDir, output);
  }

  return output;
}
