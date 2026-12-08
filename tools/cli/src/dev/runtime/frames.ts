import type { App } from "@vulcania/app";
import { RUNTIME_STATE } from "./constants.ts";

export function safeFrame(app: App): void {
  const body = RUNTIME_STATE.frameBody;

  if (!body) return;

  try {
    body(app);
    RUNTIME_STATE.goodBody = body;
  } catch (error) {
    if (RUNTIME_STATE.failedBody !== body) {
      console.error(
        "[Vulcania CLI] Frame threw, running the last working version until the next edit:",
        error
      );
      RUNTIME_STATE.failedBody = body;
    }

    // Never let a bad edit end the loop. With no working version yet,
    // keep retrying the same body (the error stays logged once).
    if (RUNTIME_STATE.goodBody && RUNTIME_STATE.goodBody !== body) {
      RUNTIME_STATE.frameBody = RUNTIME_STATE.goodBody;
    }
  }
}
