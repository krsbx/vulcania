import type { App } from "@vulcania/app";
import { RUNTIME_STATE } from "./constants.ts";
import type { RuntimeHandlers } from "./types.ts";

export function configureRuntime(handlers: RuntimeHandlers): void {
  RUNTIME_STATE.handlers = handlers;
}

/** The App created by the entry, once it has created one */
export function getApp(): App | null {
  return RUNTIME_STATE.app;
}

/** Resolves when the next load calls `app.run()` */
export function nextRun(): Promise<void> {
  return new Promise((resolve) => (RUNTIME_STATE.onRun = resolve));
}
