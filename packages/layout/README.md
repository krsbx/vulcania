# @vulcania/layout

CSS-like flexbox layout engine for [vulcania](https://github.com/krsbx/vulcania).

Pure TypeScript with zero FFI or native dependencies.

## Install

```bash
bun add @vulcania/layout
# or
npm install @vulcania/layout
```

## Overview

- `layoutFlex` — flexbox layout solver supporting direction, wrap, gap, flex grow/shrink/basis, min/max constraints, margins, padding, alignment, and absolute positioning
- `listLayoutFlex`, `widgetLevelLayoutFlex` — virtualized list and widget-level layout helpers
- `wrapText`, `recordTextLayout`, `takeTextLayout` — text wrapping and layout measurement cache
- Style resolution helpers (`resolveSize`, `resolveSpacing`, `resolveConstraint`, `layoutConstraints`)
- Core style and layout types (`ViewStyle`, `TextStyle`, `Background`, `BoxShadow`, `Transition`, `WidgetDescriptor`, etc.)

## Requirements

- Bun or Node.js ≥ 26.9

## Documentation

See [docs/LAYOUT.md](https://github.com/krsbx/vulcania/blob/main/docs/LAYOUT.md) in the vulcania repository.

## License

MIT
