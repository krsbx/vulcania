import type { App } from "@vulcania/app";
import { RUNTIME_STATE } from "./constants.ts";
import { safeFrame } from "./frames.ts";
import type { FrameBody } from "./types.ts";

export function run(realRun: App["run"], frameBody: FrameBody): Promise<void> {
  RUNTIME_STATE.frameBody = frameBody;

  // Only the latest load's `await app.run()` settles when the app quits.
  // Earlier loads stay suspended there and are garbage collected.
  const pending = Promise.withResolvers<void>();
  RUNTIME_STATE.pendingRun = pending;

  const onRun = RUNTIME_STATE.onRun;
  RUNTIME_STATE.onRun = null;
  onRun?.();

  RUNTIME_STATE.loop ??= realRun(safeFrame).then(
    () => {
      RUNTIME_STATE.pendingRun?.resolve();
      RUNTIME_STATE.handlers.onQuit?.();
    },
    (error: unknown) => {
      RUNTIME_STATE.pendingRun?.reject(error);
      RUNTIME_STATE.handlers.onQuit?.(error);
    }
  );

  return pending.promise;
}
