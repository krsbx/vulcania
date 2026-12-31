# @vulcania/image

Async image decoding, saving, format probing, and animation loading helpers for [vulcania](https://github.com/krsbx/vulcania): offloads CPU/I/O-safe `SDL3_image` operations to a background worker thread so UI frame loops stay responsive even on large images or `-Os` (`MinSizeRel`) codec builds.

GPU texture uploads always happen on the main thread.

## Install

```bash
bun add @vulcania/image
# or
npm install @vulcania/image
```

Also re-exported from the umbrella package as `vulcania/image`.

## Exports

- `decodeImageAsync(file)` — decode an image file off-thread via `IMG_Load` into a CPU-side `SurfaceHandle` (caller frees with `sdl.SDL_DestroySurface`)
- `decodeImageFromMemoryAsync(data, format?)` — decode image bytes from memory off-thread via `IMG_LoadTyped_IO` (copies buffer before transferring)
- `decodeSizedSvgAsync(file, width, height)` — rasterize an SVG file at an explicit pixel size off-thread via `IMG_LoadSizedSVG_IO`
- `loadImageTextureAsync(renderer, file)` — decode off-thread, upload a GPU `SDL_Texture` on the main thread, and immediately destroy the intermediate surface
- `loadImageTextureFromMemoryAsync(renderer, data, format?)` — same as above from in-memory bytes
- `saveImageAsync(surface, file, options?)` — save a CPU-side surface to disk off-thread (`IMG_Save*`; caller must not mutate/free until settled)
- `loadAnimationAsync(file)` — load an animated image off-thread via `IMG_LoadAnimation` (caller frees with `image.IMG_FreeAnimation`)
- `probeImageFormatAsync(file)` — detect image format off-thread via `IMG_is*` (`ImageProbeFormat | null`)
- `terminateImageWorker()` — terminate the background worker if running
- Enums: `ImageWorkerOp`, `ImageSaveFormat`, `ImageProbeFormat`
- Types: `SurfaceHandle`, `AnimationHandle`, `IoStreamHandle`, `SaveImageOptions`, `WorkerRequest`, `WorkerResponse`

## Requirements

- Bun or Node.js ≥ 26.9 (with `node:ffi`)
- SDL3 and SDL3_image native libraries

## License

MIT
