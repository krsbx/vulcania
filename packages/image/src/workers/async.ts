import { sdl, type SDL_Surface } from "@vulcania/bindings";
import type { RendererHandle, TextureHandle } from "@vulcania/gpu";
import { WORKER_STATE } from "./constants.ts";
import { runInImageWorker } from "./spawner.ts";

/**
 * Decode an image file on a background worker thread via `IMG_Load`.
 * Returns a CPU-side `SDL_Surface` owned by the caller — free it with
 * `sdl.SDL_DestroySurface({ surface })` after use.
 */
export async function decodeImageAsync(file: string): Promise<SDL_Surface> {
  const surfacePtr = await runInImageWorker(file);
  return surfacePtr as unknown as SDL_Surface;
}

/**
 * Decode an image file off-thread, upload it as a GPU `SDL_Texture` on the
 * main thread, and immediately destroy the intermediate `SDL_Surface`.
 */
export async function loadImageTextureAsync(
  renderer: RendererHandle,
  file: string
): Promise<TextureHandle> {
  const surface = await decodeImageAsync(file);
  const texture = sdl.SDL_CreateTextureFromSurface({ renderer, surface });
  sdl.SDL_DestroySurface({ surface });

  if (!texture) {
    throw new Error(`SDL_CreateTextureFromSurface: ${sdl.SDL_GetError()}`);
  }

  return texture;
}

/** Terminate the background image decode worker if running. */
export async function terminateImageWorker(): Promise<void> {
  if (!WORKER_STATE.worker) return;

  const current = WORKER_STATE.worker;
  WORKER_STATE.worker = null;

  for (const job of WORKER_STATE.pending.values()) {
    job.reject(new Error("Image worker terminated"));
  }
  WORKER_STATE.pending.clear();

  await current.terminate();
}
