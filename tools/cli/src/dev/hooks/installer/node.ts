import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import { APP_SPECIFIER, PATH_SPECIFIER, SHIM_URL } from "../constants.ts";
import type { OnProjectFile } from "../types.ts";
import { importSources, versionOf } from "../utils.ts";

/**
 * Node's module hooks (`module.registerHooks`), installed once for the dev
 * process. Only loaded under Node: the named `registerHooks` import would
 * be a SyntaxError under Bun.
 *
 * 1. Deep reload. The entry is imported as `entry.ts?v=N`. Each file it
 *    imports by path inherits `?v=N` from its parent's URL, so every load
 *    re-evaluates the project's whole import graph, not just the entry.
 *    Bare package imports, and anything inside `node_modules`, keep their
 *    plain URL: they load once, so there's one `@vulcania/app`, one SDL.
 *
 * 2. `@vulcania/app`'s `App` swap. `@vulcania/app` resolves to a
 *    generated module (`SHIM_URL`) that re-exports the real package with
 *    `App` replaced by `wrapApp(App)` (../../runtime). The real package is
 *    still resolved from the importer, so the project's own copy is used.
 *
 * Every versioned file is reported through `onFile`, so the dev server
 * watches exactly the files the app imports.
 *
 * Old generations can't be unloaded (ESM has no unload), so memory grows
 * slightly with every reload. Fine for a dev session.
 */
export function installDevHooks(onFile: OnProjectFile): void {
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === APP_SPECIFIER) {
        const real = nextResolve(specifier, context);

        return {
          url: `${SHIM_URL}?real=${encodeURIComponent(real.url)}`,
          shortCircuit: true,
        };
      }

      // Narrowing: registerHooks has no filter, so leave everything that
      // can't be a versioned project import to Node straight away
      const version = versionOf(context.parentURL);

      if (version === null || !PATH_SPECIFIER.test(specifier)) {
        return nextResolve(specifier, context);
      }

      const result = nextResolve(specifier, context);

      if (
        !result.url.startsWith("file:") ||
        result.url.includes("/node_modules/")
      ) {
        return result;
      }

      onFile(fileURLToPath(result.url));

      const url = new URL(result.url);
      url.searchParams.set("v", version);

      return { ...result, url: url.href };
    },

    load(url, context, nextLoad) {
      if (!url.startsWith(SHIM_URL)) return nextLoad(url, context);

      const real = new URL(url).searchParams.get("real");

      if (!real) {
        throw new Error(`[Vulcania CLI] Malformed module URL: ${url}`);
      }

      return {
        format: "module",
        source: importSources(real),
        shortCircuit: true,
      };
    },
  });
}
