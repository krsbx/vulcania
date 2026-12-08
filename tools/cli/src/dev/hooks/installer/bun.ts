import { plugin } from "bun";
import { realpathSync } from "node:fs";
import { dirname } from "node:path";
import {
  APP_SPECIFIER,
  BUN_NAMESPACE,
  HOOKED_SPECIFIER,
} from "../constants.ts";
import type { OnProjectFile } from "../types.ts";
import { importSources } from "../utils.ts";

/** `/…/entry.ts?v=N` (see entrySpecifier) → `["/…/entry.ts", "N"]` */
const ENTRY_IMPORT = /^(?<path>\/.*|[A-Za-z]:[\\/].*)\?v=(?<version>\d+)$/;

/**
 * The same two hooks as ./node.ts, as a Bun runtime plugin. Only loaded
 * under Bun.
 *
 * One difference: Bun hands `onResolve` the importer's path without its
 * `?v=N`, so a child can't read the version from its parent. Instead:
 * - the version comes from the entry import itself (`/…/entry.ts?v=N`,
 *   see entrySpecifier), and loads run one at a time;
 * - `versioned` remembers every path given a version, starting with the
 *   entry. An import gets a version only when its importer is in there,
 *   which matches Node's "inherit it from the parent".
 *
 * Every versioned file is reported through `onFile`, like the Node hooks.
 */
export function installDevHooks(onFile: OnProjectFile): void {
  let version = "0";
  /** Project files: the entry, and every file versioned through it */
  const versioned = new Set<string>();

  plugin({
    name: "vulcania-dev",
    setup(build) {
      // The filter runs natively; the callback only sees file paths and
      // `@vulcania/app`, never other package imports
      build.onResolve({ filter: HOOKED_SPECIFIER }, (args) => {
        // The generated module's own imports (the real package, the runtime)
        if (args.namespace === BUN_NAMESPACE) return;

        if (args.path === APP_SPECIFIER) {
          return {
            path: Bun.resolveSync(APP_SPECIFIER, dirname(args.importer)),
            namespace: BUN_NAMESPACE,
          };
        }

        // The entry, as DevServer imports it: `/…/entry.ts?v=N`
        const entry = ENTRY_IMPORT.exec(args.path)?.groups;

        if (entry?.path && entry.version) {
          const { path, version: entryVersion } = entry;

          version = entryVersion;
          // Children report the entry as their importer, by its real path
          versioned.add(path);
          versioned.add(realpathSync(path));
          return;
        }

        if (!versioned.has(args.importer)) return;

        let resolved: string;

        try {
          resolved = Bun.resolveSync(args.path, dirname(args.importer));
        } catch {
          return; // Let Bun report the resolution error
        }

        if (resolved.includes("/node_modules/")) return;

        versioned.add(resolved);
        onFile(resolved);

        // A different query is a different module to Bun's cache
        return { path: `${resolved}?v=${version}` };
      });

      // `args.path` is the real package path, set by onResolve above
      build.onLoad({ filter: /.*/, namespace: BUN_NAMESPACE }, (args) => ({
        contents: importSources(args.path),
      }));
    },
  });
}
