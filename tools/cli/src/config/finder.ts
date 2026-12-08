import { access } from "node:fs/promises";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { CONFIG_FILES } from "./constants.ts";

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);

    return true;
  } catch {
    return false;
  }
}

async function findConfigInDir(
  dir: string,
  candidates: readonly string[]
): Promise<string | null> {
  const checks = await Promise.all(
    candidates.map(async (name) => {
      const fullPath = join(dir, name);
      return (await fileExists(fullPath)) ? fullPath : null;
    })
  );

  // `Promise.all` keeps input order, so `checks` is already in priority order
  const matches = checks.filter((p): p is string => p !== null);

  if (matches.length > 1) {
    console.warn(
      `[Vulcania CLI] Multiple config files in ${dir}: ${matches.join(", ")}. Using ${matches[0]}.`
    );
  }

  return matches[0] ?? null;
}

export interface FindConfigOptions {
  /**
   * Stop walking up after checking the first directory that contains a
   * `package.json` (the package root).
   *
   * Keep this on: walking past the package root lets a workspace package
   * pick up the monorepo root's config, and would import (i.e. execute) any
   * `vulcania.config.*` found above the project, such as in `$HOME`.
   *
   * @default true
   */
  stopAtPackageJson?: boolean;
  /** Optional custom list of config filenames. */
  configFiles?: readonly string[];
}

export async function findConfigPath(
  cwd: string = process.cwd(),
  options: FindConfigOptions = {}
): Promise<string | null> {
  const { stopAtPackageJson = true, configFiles = CONFIG_FILES } = options;
  let currentDir = resolve(cwd);

  while (true) {
    const found = await findConfigInDir(currentDir, configFiles);
    if (found) return found;

    if (
      stopAtPackageJson &&
      (await fileExists(join(currentDir, "package.json")))
    ) {
      return null;
    }

    const parentDir = dirname(currentDir);
    if (parentDir === currentDir) {
      return null;
    }

    currentDir = parentDir;
  }
}

export async function resolveConfigPath(
  cwd: string = process.cwd(),
  source?: string | null,
  options?: FindConfigOptions
): Promise<string | null> {
  if (source) {
    const explicitPath = isAbsolute(source) ? source : resolve(cwd, source);

    if (!(await fileExists(explicitPath))) {
      throw new Error(
        `[Vulcania CLI] Config file not found at: ${explicitPath}`
      );
    }

    return explicitPath;
  }

  return findConfigPath(cwd, options);
}
