import { Architecture, Platform } from "@vulcania/build";
import { resolveArchitecture } from "@vulcania/devtools";
import type { VulcaniaConfig } from "../types.ts";

export function resolveConfigPlatforms(
  config: VulcaniaConfig,
  throwOnEmpty: boolean
): Platform[] {
  const platforms: Platform[] = [];

  for (const k of Object.values(Platform)) {
    // `platform` may be missing entirely in an untyped JS config
    if (config?.platform?.[k]) platforms.push(k);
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
    return config.architecture?.macos ?? resolveArchitecture();
  }

  return Architecture.X64;
}
