import { runtime } from "../../../../shared/runtime.ts";
import type { SeaOptions } from "../types.ts";

export async function sea(options: SeaOptions): Promise<void> {
  const backend =
    runtime === "bun"
      ? await import("./bun.ts")
      : await import("./node/index.ts");

  return backend.sea(options);
}
