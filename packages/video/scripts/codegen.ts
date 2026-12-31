/**
 * Generate FFI bindings for `vendor/video/shim/vulcania_video.h` directly
 * into `packages/video/src/generated/` using `generateTarget` from
 * `tools/codegen` — without touching `@vulcania/bindings`.
 *
 *   bun run packages/video/scripts/codegen.ts
 *   bun run packages/video/scripts/codegen.ts --check
 */
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { generateTarget } from "../../../tools/codegen/src/generate.ts";

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(here, "..");
const repoRoot = resolve(pkgRoot, "../..");
const shimDir = join(repoRoot, "vendor/video/shim");
const check = process.argv.includes("--check");

await generateTarget(
  {
    name: "video",
    origin: "vulcania_video.h",
    headerRel: "vulcania_video.h",
    prefixes: ["vvid_", "VVID_", "Vvid"],
    vendor: "video/shim",
  },
  check,
  {
    headerPath: join(shimDir, "vulcania_video.h"),
    includeDirs: [shimDir],
    outDir: join(pkgRoot, "src/generated"),
  }
);
