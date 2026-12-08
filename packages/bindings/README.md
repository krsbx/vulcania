# @vulcania/bindings

Generated SDL3 and satellite library FFI bindings for [vulcania](https://github.com/krsbx/vulcania) (`bun:ffi` and `node:ffi`).

This is the only package in the vulcania monorepo that opens native dynamic libraries. All bindings are generated directly from pinned C headers via `tools/codegen`.

## Install

```bash
bun add @vulcania/bindings
# or
npm install @vulcania/bindings
```

## Bound Libraries

- **SDL3** — core windowing, events, audio, GPU/2D renderer
- **SDL3_image** — image decoding
- **SDL3_ttf** — TrueType font rendering and text measurement
- **SDL3_mixer** — audio decoding/mixing
- **SDL3_shadercross** — shader cross-compilation (loaded lazily)

Also exports `runtime` (detected `bun` or `node` FFI backend) and `readCString`.

## Requirements

- Bun or Node.js ≥ 26.9 (with `node:ffi`)
- Native SDL3 libraries installed on the system or pointed to via `VULCANIA_SDL3_*_PATH` (see `@vulcania/cli download`)

## Documentation

See [docs/FFI.md](https://github.com/krsbx/vulcania/blob/main/docs/FFI.md) in the vulcania repository.

## License

MIT
