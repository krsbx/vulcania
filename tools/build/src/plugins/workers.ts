import { existsSync } from "node:fs";
import { basename, dirname, extname, resolve } from "node:path";
import type { TsdownPlugin } from "tsdown";
import { WORKERS_DIR_ENV } from "../../../shared/constants.ts";

const WORKER_NEW_URL_RE =
  /new\s+Worker\s*\(\s*new\s+URL\s*\(\s*(["'])([^"']+)\1\s*,\s*import\.meta\.url\s*\)/g;

const HELPER_CODE =
  `import { pathToFileURL as __vPathToFileUrl } from "node:url";\n` +
  `import { resolve as __vResolve } from "node:path";\n` +
  `const __vulcaniaWorkerUrl = (file) => __vPathToFileUrl(__vResolve(process.env.${WORKERS_DIR_ENV}, file));\n`;

function resolveWorkerSource(fromDir: string, specifier: string): string {
  const candidate = resolve(fromDir, specifier);
  if (existsSync(candidate)) return candidate;

  // Source `.ts` may reference `./workers.js` or `./workers.ts` depending on build state.
  const ext = extname(candidate);
  const alt =
    ext === ".js"
      ? candidate.slice(0, -3) + ".ts"
      : ext === ".ts"
        ? candidate.slice(0, -3) + ".js"
        : candidate;

  return existsSync(alt) ? alt : candidate;
}

/**
 * Rewrites `new Worker(new URL("./...", import.meta.url))` in the main bundle
 * so packed SEA apps load minified worker files from `VULCANIA_WORKERS_DIR`,
 * and records each worker entry for separate bundling.
 */
export function workersPlugin(
  collected: Map<string, string>
): TsdownPlugin {
  const nameCounts = new Map<string, number>();

  const allocateOutName = (entryPath: string): string => {
    const existing = collected.get(entryPath);
    if (existing) return existing;

    const base = basename(entryPath, extname(entryPath));
    const count = (nameCounts.get(base) ?? 0) + 1;
    nameCounts.set(base, count);
    const outName = count === 1 ? `${base}.js` : `${base}-${count}.js`;
    collected.set(entryPath, outName);
    return outName;
  };

  return {
    name: "vulcania-workers",
    transform(code: string, id: string) {
      if (!code.includes("Worker") || !code.includes("import.meta.url")) {
        return null;
      }

      let matched = false;
      const dir = dirname(id);
      const rewritten = code.replace(
        WORKER_NEW_URL_RE,
        (_full: string, quote: string, specifier: string) => {
          matched = true;
          const entryPath = resolveWorkerSource(dir, specifier);
          const outName = allocateOutName(entryPath);
          return `new Worker((process.env.${WORKERS_DIR_ENV} ? __vulcaniaWorkerUrl(${JSON.stringify(outName)}) : new URL(${quote}${specifier}${quote}, import.meta.url))`;
        }
      );

      if (!matched) return null;
      return `${HELPER_CODE}${rewritten}`;
    },
  };
}
