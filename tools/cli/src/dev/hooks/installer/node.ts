import { registerHooks } from "node:module";
import { RUNTIME_URL } from "../../runtime/index.ts";
import { APP_SPECIFIER, SHIM_URL } from "../constants.ts";
import { isBareSpecifier, versionOf } from "../utils.ts";

/**
 * Two module hooks, installed once for the dev process:
 *
 * 1. Deep reload. The entry is imported as `entry.ts?v=N`. Each file it
 *    imports by path inherits `?v=N` from its parent, so every load
 *    re-evaluates the project's whole import graph, not just the entry.
 *    Bare package imports, and anything inside `node_modules`, keep their
 *    plain URL: they load once, so there's one `@vulcania/app`, one SDL.
 *
 * 2. `@vulcania/app`'s `App` swap. A generated module re-exports the
 *    real package with `App` replaced by `wrapApp(App)` (runtime.ts).
 *    The real package is still resolved from the importer, so the
 *    project's own copy is used.
 *
 * Old generations can't be unloaded (ESM has no unload), so memory grows
 * slightly with every reload. Fine for a dev session.
 */
export function installDevHooks(): void {
  registerHooks({
    resolve(specifier, context, nextResolve) {
      const fromShim = context.parentURL?.startsWith(SHIM_URL) ?? false;

      if (specifier === APP_SPECIFIER && !fromShim) {
        const real = nextResolve(specifier, context);

        return {
          url: `${SHIM_URL}?real=${encodeURIComponent(real.url)}`,
          shortCircuit: true,
        };
      }

      const result = nextResolve(specifier, context);
      const version = versionOf(context.parentURL);

      if (
        version === null ||
        isBareSpecifier(specifier) ||
        !result.url.startsWith("file:") ||
        result.url.includes("/node_modules/")
      ) {
        return result;
      }

      const url = new URL(result.url);
      url.searchParams.set("v", version);

      return { ...result, url: url.href };
    },

    load(url, context, nextLoad) {
      if (!url.startsWith(SHIM_URL)) return nextLoad(url, context);

      const real = new URL(url).searchParams.get("real");

      if (!real) throw new Error(`[DEV] Malformed module URL: ${url}`);

      // A local export takes precedence over the same name from `export *`
      const source = [
        `import { App as RealApp } from ${JSON.stringify(real)};`,
        `import { wrapApp } from ${JSON.stringify(RUNTIME_URL)};`,
        `export * from ${JSON.stringify(real)};`,
        `export const App = wrapApp(RealApp);`,
      ].join("\n");

      return { format: "module", source, shortCircuit: true };
    },
  });
}
