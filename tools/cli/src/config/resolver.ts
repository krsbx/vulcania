import {
  Architecture,
  getHostArchitecture,
  Platform,
} from "@vulcania/build";
import type { VulcaniaConfig } from "../types.ts";

export function resolveConfigPlatforms(
  config: VulcaniaConfig,
  throwOnEmpty: boolean
): Platform[] {
  const platforms: Platform[] = [];

  for (const platform of Object.values(Platform)) {
    // `platform` may be missing entirely in an untyped JS config
    if (config?.platform?.[platform]) platforms.push(platform);
  }

  if (!platforms.length && throwOnEmpty) {
    throw new Error(`[Vulcania CLI] Missing platform on config!`);
  }

  return platforms;
}

export function resolveConfigArchitecture(
  platform: Platform,
  config: VulcaniaConfig
): Architecture {
  if (platform === Platform.MacOS) {
    return config.architecture?.macos ?? getHostArchitecture();
  }

  return Architecture.X64;
}
