import type { App } from "@vulcania/app";

/** The callback an entry passes to `app.run()` */
export interface FrameBody {
  (app: App): void;
}

export interface RuntimeHandlers {
  onApp?(app: App): void;
  /** The loop ended: the window closed, or the loop threw (`error`) */
  onQuit?(error?: unknown): void;
}

export interface RuntimeState {
  app: App | null;
  /** The frame body the loop calls */
  frameBody: FrameBody | null;
  /** Last frame body that completed a frame: the fallback when one throws */
  goodBody: FrameBody | null;
  /** Last frame body that threw, so its error is logged once */
  failedBody: FrameBody | null;
  loop: Promise<void> | null;
  /** `app.run()` promise of the latest load */
  pendingRun: PromiseWithResolvers<void> | null;
  /** Resolves `nextRun()` */
  onRun: (() => void) | null;
  handlers: RuntimeHandlers;
}
