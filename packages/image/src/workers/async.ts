import { sdl } from "@vulcania/bindings";
import type { RendererHandle, TextureHandle } from "@vulcania/gpu";
import { WORKER_STATE } from "./constants.ts";
import { type ImageProbeFormat, ImageWorkerOp } from "./enums.ts";
import { runInImageWorker } from "./spawner.ts";
import type {
  AnimationHandle,
  SaveImageOptions,
  SurfaceHandle,
} from "./types.ts";

function uploadSurfaceToTexture(
  renderer: RendererHandle,
  surface: SurfaceHandle
): TextureHandle {
  const texture = sdl.SDL_CreateTextureFromSurface({ renderer, surface });
  sdl.SDL_DestroySurface({ surface });

  if (!texture) {
    throw new Error(`SDL_CreateTextureFromSurface: ${sdl.SDL_GetError()}`);
  }

  return texture;
}

/**
 * Decode an image file on a background worker thread via `IMG_Load`.
 * Returns a CPU-side `SDL_Surface` owned by the caller — free it with
 * `sdl.SDL_DestroySurface({ surface })` after use.
 */
export async function decodeImageAsync(file: string): Promise<SurfaceHandle> {
  const surfacePtr = await runInImageWorker<number>((id) => ({
    id,
    type: ImageWorkerOp.LoadFile,
    file,
  }));
  return surfacePtr as unknown as SurfaceHandle;
}

/**
 * Decode image bytes from memory on a background worker thread via
 * `IMG_LoadTyped_IO`. Copies `data` before transferring so caller memory stays
 * intact. Caller owns the returned `SDL_Surface`.
 */
export async function decodeImageFromMemoryAsync(
  data: Uint8Array,
  format?: string
): Promise<SurfaceHandle> {
  const copy = data.slice();
  const surfacePtr = await runInImageWorker<number>(
    (id) => ({
      id,
      type: ImageWorkerOp.LoadMemory,
      data: copy,
      format,
    }),
    [copy.buffer]
  );
  return surfacePtr as unknown as SurfaceHandle;
}

/**
 * Rasterize an SVG file at an explicit pixel size on a background worker
 * thread via `IMG_LoadSizedSVG_IO`. Caller owns the returned `SDL_Surface`.
 */
export async function decodeSizedSvgAsync(
  file: string,
  width: number,
  height: number
): Promise<SurfaceHandle> {
  const surfacePtr = await runInImageWorker<number>((id) => ({
    id,
    type: ImageWorkerOp.LoadSizedSvg,
    file,
    width,
    height,
  }));
  return surfacePtr as unknown as SurfaceHandle;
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
  return uploadSurfaceToTexture(renderer, surface);
}

/**
 * Decode image bytes from memory off-thread, upload a GPU `SDL_Texture` on the
 * main thread, and immediately destroy the intermediate `SDL_Surface`.
 */
export async function loadImageTextureFromMemoryAsync(
  renderer: RendererHandle,
  data: Uint8Array,
  format?: string
): Promise<TextureHandle> {
  const surface = await decodeImageFromMemoryAsync(data, format);
  return uploadSurfaceToTexture(renderer, surface);
}

/**
 * Save a CPU-side `SDL_Surface` to disk on a background worker thread.
 * Caller must NOT mutate or destroy `surface` until the returned promise settles.
 */
export async function saveImageAsync(
  surface: SurfaceHandle,
  file: string,
  options?: SaveImageOptions
): Promise<void> {
  await runInImageWorker<void>((id) => ({
    id,
    type: ImageWorkerOp.SaveFile,
    surfacePtr: Number(surface),
    file,
    format: options?.format,
    quality: options?.quality,
  }));
}

/**
 * Load an animated image (GIF, WebP, AVIF, etc.) on a background worker thread
 * via `IMG_LoadAnimation`. Caller owns the returned `IMG_Animation` and must
 * free it with `image.IMG_FreeAnimation({ anim })`.
 */
export async function loadAnimationAsync(file: string): Promise<AnimationHandle> {
  const animationPtr = await runInImageWorker<number>((id) => ({
    id,
    type: ImageWorkerOp.LoadAnimation,
    file,
  }));
  return animationPtr as unknown as AnimationHandle;
}

/**
 * Detect an image file's format on a background worker thread using `IMG_is*`.
 * Returns `null` if unrecognized.
 */
export async function probeImageFormatAsync(
  file: string
): Promise<ImageProbeFormat | null> {
  return runInImageWorker<ImageProbeFormat | null>((id) => ({
    id,
    type: ImageWorkerOp.ProbeFormat,
    file,
  }));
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
