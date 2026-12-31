import { rm } from "node:fs/promises";
import { resolve } from "node:path";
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
   * Emit declarations into `dist` alongside the JS output
   * @default true
   */
  buildTypes?: boolean;
  /**
   * Bundle declarations instead of a plain `tsc` emit, inlining types
   * imported from outside the package's `src` (e.g. `tools/shared/*`).
   * Output stays in `dist`. Has no effect when `buildTypes` is false.
   * @default false
   */
  bundleTypes?: boolean;
};

export async function build(
  source: string,
  options: BuildOptions = {}
): Promise<void> {
  const {
    buildCjs: cjs = false,
    buildEsm: esm = true,
    buildTypes: types = true,
    bundleTypes = false,
    ...tsdownOptions
  } = options;

  // Clean once up front so parallel JS and declaration builds don't wipe each other.
  await rm(resolve(source, "dist"), { recursive: true, force: true });

  const builds: Promise<void>[] = [];

  if (cjs) {
    builds.push(buildCjs(source, tsdownOptions));
  }

  if (esm) {
    builds.push(buildEsm(source, tsdownOptions));
  }

  if (types) {
    builds.push(
      bundleTypes
        ? buildBundledTypes(source, undefined, { hash: tsdownOptions.hash })
        : buildTypes(source)
    );
  }

  await Promise.all(builds);

  process.exit();
}

export { buildBundledTypes, buildCjs, buildEsm, buildTypes };
