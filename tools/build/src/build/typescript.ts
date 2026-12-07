import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

// The one `createRequire` in the build pipeline. Keep it to this module:
// once a second module needs rolldown's `require` shim, the shim is
// hoisted into a shared `rolldown-runtime-*` chunk instead of being inlined.
const require = createRequire(import.meta.url);

// TS 7 native compiler (aliased as `@typescript/native` at the repo root).
const tscPkg = require.resolve("@typescript/native/package.json");

/** Path to the TS 7 `tsc` binary. */
export const tscBinary: string = resolve(
  dirname(tscPkg),
  require(tscPkg).bin.tsc
);

/** `file://` URL of the TS 7 module, for rolldown-plugin-dts's `tsgo`. */
export const tsNativeModuleUrl: string = pathToFileURL(
  require.resolve("@typescript/native")
).href;
