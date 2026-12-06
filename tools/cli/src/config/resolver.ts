import { Platform } from "@vulcania/build";
import type { VulcaniaConfig } from "../types.ts";

export function resolveConfigPlatforms(config: VulcaniaConfig): Platform[] {
  const platforms: Platform[] = [];

  for (const k of Object.values(Platform)) {
    if (config.platform[k]) platforms.push(k);
  }

  return platforms;
}
