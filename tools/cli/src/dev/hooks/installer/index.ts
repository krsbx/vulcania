import { runtime } from "../../../../../shared/runtime.ts";
import type { OnProjectFile } from "../types.ts";

/**
 * Installs the dev module hooks for the current runtime. Each backend is
 * imported only on its own runtime: `node.ts` imports `registerHooks`
 * (missing in Bun), `bun.ts` imports `bun` (missing in Node).
 */
export async function installDevHooks(onFile: OnProjectFile): Promise<void> {
  const backend =
    runtime === "bun" ? await import("./bun.ts") : await import("./node.ts");

  backend.installDevHooks(onFile);
}
