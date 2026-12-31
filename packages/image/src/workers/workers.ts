import { image, sdl } from "@vulcania/bindings";
import { parentPort } from "node:worker_threads";
import type { WorkerRequest, WorkerResponse } from "./types.ts";

if (parentPort) {
  const port = parentPort;
  port.on("message", (req: WorkerRequest) => {
    try {
      const surface = image.IMG_Load({ file: req.file });
      if (!surface) {
        port.postMessage({
          id: req.id,
          ok: false,
          error: sdl.SDL_GetError() || `IMG_Load failed for ${req.file}`,
        } satisfies WorkerResponse);
        return;
      }

      // Pass numeric pointer address so structuredClone works on Bun & Node.
      // Main thread owns the surface and must call SDL_DestroySurface.
      port.postMessage({
        id: req.id,
        ok: true,
        surfacePtr: Number(surface),
      } satisfies WorkerResponse);
    } catch (error) {
      port.postMessage({
        id: req.id,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      } satisfies WorkerResponse);
    }
  });
}
