import * as nodeModule from "node:module";
import { pathToFileURL } from "node:url";
import { runtime } from "../../../../shared/runtime.ts";
import { RUNTIME_URL } from "../runtime/index.ts";

/** The `?v=` load generation of a `file:` URL, if it has one */
export function versionOf(url: string | undefined): string | null {
  if (!url?.startsWith("file:")) return null;

  return new URL(url).searchParams.get("v");
}

/**
 * How DevServer imports load `version` of the entry: `entry.ts?v=N`.
 * - Node: a `file:` URL (a plain absolute path isn't a valid specifier on
 *   Windows).
 * - Bun: the plain path. Bun turns a `file:` URL into a path and drops its
 *   query, which would hit the cached entry every time.
 */
export function entrySpecifier(entry: string, version: number): string {
  const base = runtime === "bun" ? entry : pathToFileURL(entry).href;

  return `${base}?v=${version}`;
}

/**
 * Whether module hooks can be installed: Node's `module.registerHooks`
 * (Node ≥ 22.15) or Bun's runtime `Bun.plugin`.
 *
 * `node:module` is imported as a namespace on purpose: a named
 * `registerHooks` import is a link-time SyntaxError under Bun, which
 * would crash every CLI command, not just `dev`.
 */
export function canInstallDevHooks(): boolean {
  return (
    typeof nodeModule.registerHooks === "function" ||
    (typeof Bun !== "undefined" && typeof Bun.plugin === "function")
  );
}

/**
 * Source of the generated `@vulcania/app` module: the real package
 * (`real`, a URL or absolute path) re-exported, with `App` replaced by
 * `wrapApp(App)`. A local export takes precedence over the same name from
 * `export *`, so everything else passes through unchanged.
 */
export function importSources(real: string): string {
  return [
    `import { App as RealApp } from ${JSON.stringify(real)};`,
    `import { wrapApp } from ${JSON.stringify(RUNTIME_URL)};`,
    `export * from ${JSON.stringify(real)};`,
    `export const App = wrapApp(RealApp);`,
  ].join("\n");
}
