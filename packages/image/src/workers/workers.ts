import { image, sdl } from "@vulcania/bindings";
import { parentPort } from "node:worker_threads";
import { ImageProbeFormat, ImageSaveFormat, ImageWorkerOp } from "./enums.ts";
import type {
  IoStreamHandle,
  SurfaceHandle,
  WorkerRequest,
  WorkerResponse,
} from "./types.ts";

const FORMAT_PROBES: ReadonlyArray<
  readonly [ImageProbeFormat, (src: IoStreamHandle) => boolean]
> = [
  [ImageProbeFormat.Png, (src) => image.IMG_isPNG({ src })],
  [ImageProbeFormat.Jpg, (src) => image.IMG_isJPG({ src })],
  [ImageProbeFormat.Webp, (src) => image.IMG_isWEBP({ src })],
  [ImageProbeFormat.Avif, (src) => image.IMG_isAVIF({ src })],
  [ImageProbeFormat.Gif, (src) => image.IMG_isGIF({ src })],
  [ImageProbeFormat.Bmp, (src) => image.IMG_isBMP({ src })],
  [ImageProbeFormat.Svg, (src) => image.IMG_isSVG({ src })],
  [ImageProbeFormat.Ico, (src) => image.IMG_isICO({ src })],
  [ImageProbeFormat.Tif, (src) => image.IMG_isTIF({ src })],
  [ImageProbeFormat.Jxl, (src) => image.IMG_isJXL({ src })],
  [ImageProbeFormat.Qoi, (src) => image.IMG_isQOI({ src })],
];

function saveSurface(
  surface: SurfaceHandle,
  file: string,
  format?: ImageSaveFormat,
  quality = 90
): boolean {
  switch (format) {
    case ImageSaveFormat.Avif:
      return image.IMG_SaveAVIF({ surface, file, quality });

    case ImageSaveFormat.Bmp:
      return image.IMG_SaveBMP({ surface, file });

    case ImageSaveFormat.Cur:
      return image.IMG_SaveCUR({ surface, file });

    case ImageSaveFormat.Gif:
      return image.IMG_SaveGIF({ surface, file });

    case ImageSaveFormat.Ico:
      return image.IMG_SaveICO({ surface, file });

    case ImageSaveFormat.Jpg:
      return image.IMG_SaveJPG({ surface, file, quality });

    case ImageSaveFormat.Png:
      return image.IMG_SavePNG({ surface, file });

    default:
      return image.IMG_Save({ surface, file });
  }
}

if (parentPort) {
  const port = parentPort;
  port.on("message", (req: WorkerRequest) => {
    try {
      switch (req.type) {
        case ImageWorkerOp.LoadFile: {
          const surface = image.IMG_Load({ file: req.file });
          if (!surface) {
            throw new Error(
              sdl.SDL_GetError() || `IMG_Load failed for ${req.file}`
            );
          }

          port.postMessage({
            id: req.id,
            ok: true,
            type: req.type,
            surfacePtr: Number(surface),
          } satisfies WorkerResponse);

          return;
        }

        case ImageWorkerOp.LoadMemory: {
          const src = sdl.SDL_IOFromConstMem({
            mem: req.data,
            size: req.data.byteLength,
          });

          if (!src) {
            throw new Error(sdl.SDL_GetError() || "SDL_IOFromConstMem failed");
          }

          const surface = image.IMG_LoadTyped_IO({
            src,
            closeio: true,
            type: req.format ?? null,
          });

          if (!surface) {
            throw new Error(sdl.SDL_GetError() || "IMG_LoadTyped_IO failed");
          }

          port.postMessage({
            id: req.id,
            ok: true,
            type: req.type,
            surfacePtr: Number(surface),
          } satisfies WorkerResponse);

          return;
        }

        case ImageWorkerOp.LoadSizedSvg: {
          const src = sdl.SDL_IOFromFile({ file: req.file, mode: "rb" });

          if (!src) {
            throw new Error(
              sdl.SDL_GetError() || `SDL_IOFromFile failed for ${req.file}`
            );
          }

          const surface = image.IMG_LoadSizedSVG_IO({
            src,
            width: req.width,
            height: req.height,
          });

          sdl.SDL_CloseIO({ context: src });

          if (!surface) {
            throw new Error(
              sdl.SDL_GetError() || `IMG_LoadSizedSVG_IO failed for ${req.file}`
            );
          }

          port.postMessage({
            id: req.id,
            ok: true,
            type: req.type,
            surfacePtr: Number(surface),
          } satisfies WorkerResponse);

          return;
        }

        case ImageWorkerOp.SaveFile: {
          const surface = req.surfacePtr as unknown as SurfaceHandle;

          const ok = saveSurface(surface, req.file, req.format, req.quality);
          if (!ok) {
            throw new Error(
              sdl.SDL_GetError() || `IMG_Save failed for ${req.file}`
            );
          }

          port.postMessage({
            id: req.id,
            ok: true,
            type: req.type,
          } satisfies WorkerResponse);

          return;
        }

        case ImageWorkerOp.LoadAnimation: {
          const animation = image.IMG_LoadAnimation({ file: req.file });

          if (!animation) {
            throw new Error(
              sdl.SDL_GetError() || `IMG_LoadAnimation failed for ${req.file}`
            );
          }

          port.postMessage({
            id: req.id,
            ok: true,
            type: req.type,
            animationPtr: Number(animation),
          } satisfies WorkerResponse);

          return;
        }

        case ImageWorkerOp.ProbeFormat: {
          const src = sdl.SDL_IOFromFile({ file: req.file, mode: "rb" });

          if (!src) {
            throw new Error(
              sdl.SDL_GetError() || `SDL_IOFromFile failed for ${req.file}`
            );
          }

          let detected: ImageProbeFormat | null = null;

          for (const [format, probe] of FORMAT_PROBES) {
            if (probe(src)) {
              detected = format;
              break;
            }
          }

          sdl.SDL_CloseIO({ context: src });

          port.postMessage({
            id: req.id,
            ok: true,
            type: req.type,
            format: detected,
          } satisfies WorkerResponse);

          return;
        }
      }
    } catch (error) {
      port.postMessage({
        id: req.id,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      } satisfies WorkerResponse);
    }
  });
}
