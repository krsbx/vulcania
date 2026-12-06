import { pathToFileURL } from "node:url";
import type { VulcaniaConfig, VulcaniaConfigExport } from "../types.ts";
import { type FindConfigOptions, resolveConfigPath } from "./finder.ts";

export interface LoadConfigOptions extends FindConfigOptions {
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

  const path = await resolveConfigPath(cwd, options.configFile, options);

  if (!path) return null;

  let mod: { default?: VulcaniaConfigExport };

  try {
    mod = await import(pathToFileURL(path).href);
  } catch (err) {
    // Put the reason in the message too: most terminals never print `cause`
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`[Vulcania CLI] failed to load ${path}: ${reason}`, {
      cause: err,
    });
  }

  const exported = mod.default;

  if (exported === undefined) {
    throw new Error(`[Vulcania CLI] ${path} has no default export`);
  }

  // Await either way: an async function (or a promise) is still an object,
  // so without this a JS config's Promise would pass the check below.
  const config: unknown =
    typeof exported === "function" ? await exported() : await exported;

  if (typeof config !== "object" || config === null) {
    throw new Error(
      `[Vulcania CLI] ${path} must export an object (or a function returning one)`
    );
  }

  return { config: config as VulcaniaConfig, path };
}
