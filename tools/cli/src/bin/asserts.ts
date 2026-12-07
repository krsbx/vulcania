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

export function assertConfigEntry(
  config: VulcaniaConfig
): asserts config is VulcaniaConfig & { entry: string } {
  if (typeof config.entry !== "string") {
    throw new Error(`[Vulcania CLI] config.entry must be a string`);
  }

  if (!config.entry) {
    throw new Error(`[Vulcania CLI] config.entry must not be empty`);
  }
}

export function assertRequiredConfig(config: VulcaniaConfig): void {
  assertConfigLibrary(config);
  assertConfigEntry(config);
}
