import type { ExePlatform } from "@tsdown/exe";
import { Platform } from "../enums.ts";
import { resolveTargetArchitecture } from "../resolver.ts";
import type { SeaOptions } from "../types.ts";

const BUN_PLATFORM = {
  [Platform.Windows]: "windows",
  [Platform.Linux]: "linux",
  [Platform.MacOS]: "darwin",
} as const satisfies Record<Platform, string>;

export function resolveBunSeaTarget(
  options: SeaOptions
): Bun.Build.CompileTarget {
  return `bun-${BUN_PLATFORM[options.platform]}-${resolveTargetArchitecture(options.platform, options.architecture)}` as const;
}

const NODE_PLATFORM = {
  [Platform.Windows]: "win",
  [Platform.Linux]: "linux",
  [Platform.MacOS]: "darwin",
} as const satisfies Record<Platform, ExePlatform>;

export function resolveNodeSeaPlatform(platform: Platform): ExePlatform {
  return NODE_PLATFORM[platform];
}
