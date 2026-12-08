/**
 * Keeps one `App` alive across reloads, so an unchanged entry (the same
 * file `vulcania pack` bundles, which does `new App(...)` and
 * `await app.run(...)` itself) can be hot-reloaded.
 *
 * In dev, `@vulcania/app`'s `App` is replaced by `wrapApp(App)` (see
 * ../hooks). Each reload re-evaluates the entry, and with it:
 * - `new App(options)` returns the App created by the first load. Its
 *   options only apply at startup.
 * - `app.run(frameBody)` swaps `frameBody` into the loop the first load
 *   started. The loop keeps running, so windows and the reconciler's
 *   uncontrolled widget state survive the swap.
 */
import type { App } from "@vulcania/app";
import { RUNTIME_STATE } from "./constants.ts";
import { run } from "./runner.ts";

export type { FrameBody, RuntimeHandlers } from "./types.ts";
export { configureRuntime, getApp, nextRun } from "./utils.ts";

/**
 * URL of this module, the one exporting `wrapApp`. The generated
 * `@vulcania/app` module imports `wrapApp` from it, and gets the same
 * module copy (and so the same `RUNTIME_STATE`) as the dev server.
 */
export const RUNTIME_URL = import.meta.url;

export function wrapApp(RealApp: typeof App): typeof App {
  return new Proxy(RealApp, {
    construct(target, args, newTarget): App {
      if (RUNTIME_STATE.app) return RUNTIME_STATE.app;

      const app = Reflect.construct(target, args, newTarget) as App;
      const realRun = app.run.bind(app);

      app.run = (frameBody): Promise<void> => run(realRun, frameBody);

      RUNTIME_STATE.app = app;
      RUNTIME_STATE.handlers.onApp?.(app);

      return app;
    },
  });
}
