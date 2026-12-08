import { runtime } from "../../runtime/constants.ts";

export async function installDevHooks(): Promise<void> {
  const backend =
    runtime === "bun"
      ? await import("./node.ts")
      : { installDevHooks: () => void 0 };

  return backend.installDevHooks();
}
