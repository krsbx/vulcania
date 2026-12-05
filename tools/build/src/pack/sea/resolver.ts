import type { ExePlatform } from "@tsdown/exe";
import { Architecture, Platform } from "../enums.ts";
import { resolvePlatform } from "../resolver.ts";
import type { SeaOptions } from "../types.ts";

export function resolveArch(
  platform: Platform,
  architecture: Architecture | null | undefined
): Architecture {
  if (architecture === Architecture.ARM64) return Architecture.ARM64;
  if (architecture === Architecture.X64) return Architecture.X64;

  // Not specified: a native build matches the host; a cross build defaults
  // to x64, still the most common Windows/Linux machine.
  return platform === resolvePlatform() && process.arch === Architecture.ARM64
    ? Architecture.ARM64
    : Architecture.X64;
}

const BUN_PLATFORM = {
  [Platform.Windows]: "windows",
  [Platform.Linux]: "linux",
  [Platform.MacOS]: "darwin",
} as const satisfies Record<Platform, string>;

export function resolveBunSeaTarget(
  options: SeaOptions
): Bun.Build.CompileTarget {
  return `bun-${BUN_PLATFORM[options.platform]}-${resolveArch(options.platform, options.architecture)}` as const;
}

const NODE_PLATFORM = {
  [Platform.Windows]: "win",
  [Platform.Linux]: "linux",
  [Platform.MacOS]: "darwin",
} as const satisfies Record<Platform, ExePlatform>;

export function resolveNodeSeaPlatform(platform: Platform): ExePlatform {
  return NODE_PLATFORM[platform];
}
