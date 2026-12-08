# vulcania

A retained-mode GUI toolkit for Node.js (≥ 26.9) and Bun, built directly on SDL3 through runtime FFI — no compiled native addon, no C/C++ toolchain required.

This is the umbrella package for the `@vulcania/*` runtime toolkit. Install `vulcania` for everything you need to build desktop apps, and optionally install `@vulcania/cli` as a devDependency for hot reload, SDL library downloads, and standalone app packing.

## Install

```bash
bun add vulcania
bun add -D @vulcania/cli
# or
npm install vulcania
npm install -D @vulcania/cli
```

## Quick Start

Download the pre-built SDL3 libraries for your platform:

```bash
npx vulcania download
```

Create your app:

```ts
import { App, Flex, Label } from "vulcania";

const app = new App({
  title: "Hello Vulcania",
  width: 640,
  height: 400,
});

app.run((win) => {
  win.root = Flex({
    style: { flex: 1, justifyContent: "center", alignItems: "center" },
    children: [Label({ text: "Hello, world!" })],
  });
});
```

Run with hot reload:

```bash
npx vulcania dev
```

## Entrypoints

- `vulcania` — re-exports `@vulcania/app` (`App`, `AppWindow`, `EventDecoder`) and `@vulcania/widgets` (all widgets, `Reconciler`, `createWidget`, and `@vulcania/core` contracts/enums/state)
- `vulcania/audio` — push-model audio (`@vulcania/audio`)
- `vulcania/tessellation` — `Path2D`, curve flattening, earclip triangulation, SVG parser (`@vulcania/tessellation`)
- `vulcania/layout` — CSS-like flexbox engine (`@vulcania/layout`)
- `vulcania/animation` — style transitions and easings (`@vulcania/animation`)
- `vulcania/paint` — `paintTree`, `CanvasContext`, and shape primitives (`@vulcania/paint`)
- `vulcania/fonts` — font registry (`@vulcania/fonts`)
- `vulcania/gpu` — batched SDL3 renderer (`@vulcania/gpu`)
- `vulcania/interactions` — pointer, focus, and scroll dispatchers (`@vulcania/interactions`)
- `vulcania/bindings` — raw SDL3 + satellite FFI bindings (`@vulcania/bindings`)

## Requirements

- Bun or Node.js ≥ 26.9 (with `node:ffi`)
- SDL3 native libraries (via `npx vulcania download` or your system package manager)

## Documentation

See the [vulcania repository](https://github.com/krsbx/vulcania) and [docs](https://github.com/krsbx/vulcania/tree/main/docs).

## License

MIT
