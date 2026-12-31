import { type InlineConfig, build as tsdown } from "tsdown";
import { getTsNativeModuleUrl } from "./typescript.ts";

/**
 * Emits declarations into `dist` like `./types.ts`, but bundled
 * through rolldown-plugin-dts instead of a plain `tsc` emit.
 *
 * `tsc` never bundles, so a package importing source from outside its own
 * `src` (e.g. `tools/shared/*`) either trips TS6059 or emits a `.d.ts`
 * pointing at a path that isn't published. Bundling inlines those types the
 * same way the JS build inlines the code, keeping the package self-contained.
 *
 * Still the TS 7 native compiler — pinned to the repo's `@typescript/native`
 * alias, since the plugin would otherwise pick up `typescript` (TS 6 here).
 */
export async function build(
  source: string,
  outDir: string = "dist",
  options: Pick<InlineConfig, "hash"> = {}
): Promise<void> {
  await tsdown({
    cwd: source,
    entry: ["src/**/*.ts", "!src/**/*.d.ts", "!src/**/*.test.ts"],
    outDir,
    format: ["esm"],
    // Plain `.d.ts`, matching the paths `package.json` `types` points at.
    fixedExtension: false,
    deps: { neverBundle: ["bun"] },
    clean: false,
    // Same chunk naming as the JS build, so `enums.js` pairs with `enums.d.ts`
    hash: options.hash,
    dts: {
      dtsOnly: true,
      tsgo: {
        moduleUrl: getTsNativeModuleUrl(),
      },
    },
  });
}
