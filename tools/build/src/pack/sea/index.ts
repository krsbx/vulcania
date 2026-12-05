import { createRequire } from "node:module";
import { lazyload, runtime } from "../runtime.ts";

type Backend = Awaited<typeof import("./node/index.ts")>;

const backend = lazyload<Backend>(() => {
  const esmRequire = createRequire(import.meta.url);

  return runtime === "bun"
    ? esmRequire("./bun.ts")
    : esmRequire("./node/index.ts");
});

export const sea = backend.sea;
