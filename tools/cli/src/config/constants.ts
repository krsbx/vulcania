/** Lookup order when no explicit `--config` path is given; first hit wins. */
export const CONFIG_FILES = [
  "vulcania.config.ts",
  "vulcania.config.mts",
  "vulcania.config.cts",
  "vulcania.config.js",
  "vulcania.config.mjs",
  "vulcania.config.cjs",
] as const;
