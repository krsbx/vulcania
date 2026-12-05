import { resolveOutputPath } from "../resolver.ts";
import type { SeaOptions } from "../types.ts";
import { resolveBunSeaTarget } from "./resolver.ts";

/**
 * Compiles the already-bundled file into a standalone Bun executable.
 * `compile.target` is always set: Bun accepts the host target too, and it
 * keeps the requested architecture even when building on the same platform.
 */
export async function sea(options: SeaOptions): Promise<void> {
  const target = resolveBunSeaTarget(options);

  // Throws an AggregateError with the build logs on failure (`throw: true`
  // is the default)
  await Bun.build({
    entrypoints: [options.bundlePath],
    compile: {
      target,
      outfile: resolveOutputPath(options),
    },
  });
}
