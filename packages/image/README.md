# @vulcania/image

Async image decoding helpers for [vulcania](https://github.com/krsbx/vulcania): decodes image files on a background worker thread via `SDL3_image` (`IMG_Load`) so UI frame loops stay responsive even on large images or `-Os` (`MinSizeRel`) codec builds.

## Install

```bash
bun add @vulcania/image
# or
npm install @vulcania/image
```

## Exports

- `decodeImageAsync(file)` — decode an image file off-thread into a CPU-side `SDL_Surface` (caller frees with `sdl.SDL_DestroySurface`)
- `loadImageTextureAsync(renderer, file)` — decode off-thread, upload a GPU `SDL_Texture` on the main thread, and immediately destroy the intermediate `SDL_Surface`
- `terminateImageWorker()` — terminate the background decode worker if running

## Requirements

- Bun or Node.js ≥ 26.9 (with `node:ffi`)
- SDL3 and SDL3_image native libraries

## License

MIT
