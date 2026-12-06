import { exists } from "node:fs/promises";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { CONFIG_FILES } from "./constant";

export async function getConfigPath(
  cwd: string = process.cwd()
): Promise<string | null> {
  let dir = resolve(cwd);

  while (true) {
    for (const name of CONFIG_FILES) {
      const candidate = join(dir, name);

      if (await exists(candidate)) return candidate;
    }

    const parent = dirname(dir);
    const isOnParent = parent === dir;
    const packageFound = await exists(join(dir, "package.json"));

    if (packageFound || isOnParent) {
      return null;
    }

    dir = parent;
  }
}

export async function resolveConfigPath(
  cwd: string,
  source: string | null | undefined
): Promise<string | null> {
  let path: string | null;

  if (source) {
    path = isAbsolute(source) ? source : resolve(cwd, source);

    if (!(await exists(path))) {
      throw new Error(`[Vulcania CLI] config file not found: ${path}`);
    }
  } else {
    path = await getConfigPath(cwd);
  }

  return path;
}
