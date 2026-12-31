import { type InlineConfig, build as tsdown } from "tsdown";
import { createRequirePlugin, lazyLoadFfiPlugin } from "../plugins/index.ts";

export async function build(
  source: string,
  options: InlineConfig = {}
): Promise<void> {
  await tsdown({
    // Globs must use forward slashes; `resolve()` would give backslashes on
    // Windows, where `\` escapes and the pattern matches nothing. Keep them
    // relative and resolve against `cwd` instead.
    cwd: source,
    entry: ["src/**/*.ts", "!src/**/*.d.ts", "!src/**/*.test.ts"],
    deps: { neverBundle: ["bun"] },
    format: ["cjs"],
    outDir: "dist/cjs",
    // `.js` (not `.mjs`) — packages are `type: module`.
    fixedExtension: false,
    minify: false,
    treeshake: true,
    sourcemap: false,
    clean: true,
    dts: false,
    plugins: [lazyLoadFfiPlugin, createRequirePlugin],
    ...options,
  });
}
