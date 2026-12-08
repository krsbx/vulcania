# @vulcania/animation

Style animation engine for [vulcania](https://github.com/krsbx/vulcania): transitions, easing curves, and numeric/packed-color interpolation.

Pure TypeScript with an injectable clock — headless-testable with zero FFI dependencies.

## Install

```bash
bun add @vulcania/animation
# or
npm install @vulcania/animation
```

## Overview

- `AnimationManager` — per-widget transition state machine applied during `@vulcania/paint`'s render walk
- `easings` — standard easing curves (`linear`, `easeIn`, `easeOut`, `easeInOut`, etc.)
- `interpolate` — interpolates numeric and packed RGBA color values
- `parseColor`, `formatPacked`, `colorWithOpacity` — color parsing and packing utilities

## Requirements

- Bun or Node.js ≥ 26.9

## Documentation

See the [vulcania repository](https://github.com/krsbx/vulcania) and [architecture docs](https://github.com/krsbx/vulcania/blob/main/docs/ARCHITECTURE.md).

## License

MIT
