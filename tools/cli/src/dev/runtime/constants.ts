import type { RuntimeState } from "./types.ts";

export const RUNTIME_STATE: RuntimeState = {
  app: null,
  /** The frame body the loop calls */
  frameBody: null,
  /** Last frame body that completed a frame: the fallback when one throws */
  goodBody: null,
  /** Last frame body that threw, so its error is logged once */
  failedBody: null,
  loop: null,
  /** `app.run()` promise of the latest load */
  pendingRun: null,
  /** Resolves `nextRun()` */
  onRun: null,
  handlers: {},
};

/** Which runtime we're in — decided once, used by every library loader. */
export type Runtime = "bun" | "node";

export const runtime: Runtime =
  typeof globalThis.Bun !== "undefined" ? "bun" : "node";
