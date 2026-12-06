import { pathToFileURL } from "node:url";
import type { VulcaniaConfig, VulcaniaConfigExport } from "../types.ts";
import { resolveConfigPath } from "./finder.ts";

export interface LoadConfigOptions {
  /** Directory to search in. Defaults to `process.cwd()`. */
  cwd?: string;
  /** Explicit config path; when set, a missing file is an error. */
  configFile?: string;
}

export interface LoadedConfig {
  config: VulcaniaConfig;
  /** Absolute path of the file the config was loaded from. */
  path: string;
}

export async function loadConfig(
  options: LoadConfigOptions = {}
): Promise<LoadedConfig | null> {
  const cwd = options.cwd ?? process.cwd();

  const path = await resolveConfigPath(cwd, options.configFile);

  if (!path) return null;

  let mod: { default?: VulcaniaConfigExport };

  try {
    mod = await import(pathToFileURL(path).href);
  } catch (err) {
    throw new Error(`[Vulcania CLI] failed to load ${path}`, { cause: err });
  }

  const exported = mod.default;

  if (exported === undefined) {
    throw new Error(`[Vulcania CLI] ${path} has no default export`);
  }

  const config = typeof exported === "function" ? exported() : exported;

  if (typeof config !== "object" || config === null) {
    throw new Error(
      `[Vulcania CLI] ${path} must export an object (or a function returning one)`
    );
  }

  return { config, path };
}
