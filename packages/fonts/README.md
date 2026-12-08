# @vulcania/fonts

Font registry for [vulcania](https://github.com/krsbx/vulcania): named font descriptors (`path` + point size) materialized per window renderer as `TtfFont` instances.

## Install

```bash
bun add @vulcania/fonts
# or
npm install @vulcania/fonts
```

## Exports

- `FontManager`, `FontDescriptor` — register named fonts and materialize them per renderer
- `WindowFonts` — per-window font cache
- `fallbackFontPath`, `FALLBACK_FONT_SIZE` — platform fallback font resolution

## Requirements

- Bun or Node.js ≥ 26.9 (with `node:ffi`)
- SDL3 and SDL3_ttf native libraries

## Documentation

See [docs/RENDERING.md](https://github.com/krsbx/vulcania/blob/main/docs/RENDERING.md) in the vulcania repository.

## License

MIT
