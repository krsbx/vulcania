import type { VulcaniaConfigExport } from "./types.ts";

export type { VulcaniaConfig, VulcaniaConfigExport } from "./types.ts";

/** Identity helper so `vulcania.config.ts` gets type checking and completion. */
export function defineConfig<T extends VulcaniaConfigExport>(config: T): T {
  return config;
}
