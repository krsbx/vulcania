import type { InlineConfig } from "tsdown";
import { build as buildCjs } from "./cjs.ts";
import { build as buildEsm } from "./esm.ts";
import { build as buildBundledTypes } from "./types-bundled.ts";
import { build as buildTypes } from "./types.ts";

type BuildOptions = InlineConfig & {
  /**
   * Enable CJS build
   * @default false
   */
  buildCjs?: boolean;
  /**
   * Enable ESM build
   * @default true
   */
  buildEsm?: boolean;
  /**
   * Emit declarations once into `dist/types`, shared by ESM and CJS
   * @default true
   */
  buildTypes?: boolean;
  /**
   * Bundle declarations instead of a plain `tsc` emit, inlining types
   * imported from outside the package's `src` (e.g. `tools/shared/*`).
   * Output stays in `dist/types`. Has no effect when `buildTypes` is false.
   * @default false
   */
  bundleTypes?: boolean;
};

export async function build(source: string, options: BuildOptions = {}) {
  const {
    buildCjs: cjs = false,
    buildEsm: esm = true,
    buildTypes: types = true,
    bundleTypes = false,
    ...tsupOptions
  } = options;

  const builds: Promise<void>[] = [];

  if (cjs) {
    builds.push(buildCjs(source, tsupOptions));
  }

  if (esm) {
    builds.push(buildEsm(source, tsupOptions));
  }

  if (types) {
    builds.push(
      bundleTypes
        ? buildBundledTypes(source, undefined, { hash: tsupOptions.hash })
        : buildTypes(source)
    );
  }

  await Promise.all(builds);

  process.exit();
}

export { buildBundledTypes, buildCjs, buildEsm, buildTypes };
