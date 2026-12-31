/** Runtime-split lazy loader — mirrors libraries/sdl/index.ts. */
import { lazyload, runtime } from "@vulcania/bindings";
import { createRequire } from "node:module";

type Backend = Awaited<typeof import("./node.ts")>;

const backend = lazyload<Backend>(() => {
  const esmRequire = createRequire(import.meta.url);

  return runtime === "bun" ? esmRequire("./bun.ts") : esmRequire("./node.ts");
});

/** Raw positional symbols — the documented escape hatch (hot paths, internals). */
export const videoRaw = lazyload(() => backend.videoRaw);

/** Object-param surface — matches @vulcania/bindings' `sdl` / `ttf` style. */
export const video = lazyload(() => backend.video);
