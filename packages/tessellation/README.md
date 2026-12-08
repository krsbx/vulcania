# @vulcania/tessellation

2D vector geometry and tessellation for [vulcania](https://github.com/krsbx/vulcania): `Path2D`, curve flattening, earclip polygon triangulation, and an SVG path/document parser.

Pure TypeScript with zero FFI or native dependencies.

## Install

```bash
bun add @vulcania/tessellation
# or
npm install @vulcania/tessellation
```

## Exports

- `Path2D`, `Path2DContour`, `PathCommandType` — path command builder and contour extraction
- `flattenPath`, `flattenArc`, `flattenCubic`, `flattenQuadratic` — adaptive curve flattening to polylines
- `earclip`, `tessellatePath` — polygon triangulation into triangle vertex/index buffers
- `parseSvgPath`, `parseSvgDocument`, `parseTransform`, `Matrix2D` — SVG path, transform matrix, and document parsing

## Requirements

- Bun or Node.js ≥ 26.9

## Documentation

See the [vulcania repository](https://github.com/krsbx/vulcania) and [rendering docs](https://github.com/krsbx/vulcania/blob/main/docs/RENDERING.md).

## License

MIT
