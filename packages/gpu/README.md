# @vulcania/gpu

Batched SDL3 renderer for [vulcania](https://github.com/krsbx/vulcania): packs 2D geometry into `SDL_Vertex` buffers and flushes per texture batch via `SDL_RenderGeometryRaw`.

## Install

```bash
bun add @vulcania/gpu
# or
npm install @vulcania/gpu
```

## Exports

- `GpuRenderer` — batched 2D geometry, triangle, rect, rounded-rect, text, and texture renderer
- `TtfFont`, `TextDrawOptions` — SDL3_ttf text rendering and measurement
- `createTextureFromPixels`, `destroyTexture` — RGBA pixel buffer texture helpers
- Color conversion and geometry types

## Requirements

- Bun or Node.js ≥ 26.9 (with `node:ffi`)
- SDL3, SDL3_image, and SDL3_ttf native libraries

## Documentation

See [docs/RENDERING.md](https://github.com/krsbx/vulcania/blob/main/docs/RENDERING.md) in the vulcania repository.

## License

MIT
