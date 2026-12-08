# @vulcania/paint

Generic rendering engine for [vulcania](https://github.com/krsbx/vulcania): walks laid-out widget trees (`shadow → border → background → widget painter → children`) and provides `CanvasContext` and shape/fill/shadow primitives.

## Install

```bash
bun add @vulcania/paint
# or
npm install @vulcania/paint
```

## Exports

- `paintTree`, `PaintContext`, `Painter`, `TextPainter`, `WidgetPainter`, `WidgetPainters` — tree walk and structural renderer contracts
- `CanvasContext`, `CanvasContextOptions` — 2D canvas drawing context backed by `@vulcania/tessellation` and `@vulcania/gpu`
- `resolveStyle`, `resolveFont`, `effectiveStatesFor` — pseudo-state and animation style resolution
- `paintBackground`, `paintBorder`, `paintShadow`, `fillShape`, `paintContinuousFill`, `paintSteppedFill` — reusable drawing primitives

## Requirements

- Bun or Node.js ≥ 26.9

## Documentation

See [docs/RENDERING.md](https://github.com/krsbx/vulcania/blob/main/docs/RENDERING.md) in the vulcania repository.

## License

MIT
