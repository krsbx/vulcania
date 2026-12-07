import type { VulcaniaConfig } from "../types.ts";

export function assertConfigLibrary(
  config: VulcaniaConfig
): asserts config is VulcaniaConfig & { library: string } {
  if (typeof config.library !== "string") {
    throw new Error(`[Vulcania CLI] config.library must be a string`);
  }

  if (!config.library) {
    throw new Error(`[Vulcania CLI] config.library must not be empty`);
  }
}
