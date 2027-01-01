# vulcania

A retained-mode GUI toolkit for Node.js (≥ 26.9) and Bun, built directly on SDL3 through runtime FFI — no compiled native addon, no C/C++ toolchain required.

This is the all-in-one umbrella package for the `@vulcania/*` toolkit, including the runtime, widgets, devtools, and the `vulcania` CLI. When you pack your app with `vulcania pack`, only the modules your app imports are bundled into the final executable.

## Install

```bash
bun add vulcania
# or
npm install vulcania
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

Run with hot reload, or pack a standalone desktop app:

```bash
npx vulcania dev
npx vulcania pack
```

## Entrypoints

- `vulcania` — re-exports `@vulcania/app` (`App`, `AppWindow`, `EventDecoder`) and `@vulcania/widgets` (all widgets, `Reconciler`, `createWidget`, and `@vulcania/core` contracts/enums/state)
- `vulcania/audio` — push-model audio and async worker decode/generation (`@vulcania/audio`)
- `vulcania/video` — opt-in WebM/AV1/Opus playback with sync/worker-backed players (`@vulcania/video`)
- `vulcania/tessellation` — `Path2D`, curve flattening, earclip triangulation, SVG parser (`@vulcania/tessellation`)
- `vulcania/layout` — CSS-like flexbox engine (`@vulcania/layout`)
- `vulcania/animation` — style transitions and easings (`@vulcania/animation`)
- `vulcania/paint` — `paintTree`, `CanvasContext`, and shape primitives (`@vulcania/paint`)
- `vulcania/fonts` — font registry (`@vulcania/fonts`)
- `vulcania/gpu` — batched SDL3 renderer (`@vulcania/gpu`)
- `vulcania/image` — async image decoding, saving, format probing, and animation loading over worker threads (`@vulcania/image`)
- `vulcania/interactions` — pointer, focus, and scroll dispatchers (`@vulcania/interactions`)
- `vulcania/bindings` — raw SDL3 + satellite FFI bindings (`@vulcania/bindings`)
- `vulcania/cli` — CLI config helper `defineConfig` (`@vulcania/cli`)
- `vulcania/devtools` — live widget inspector & FFI setup helpers (`@vulcania/devtools`)
- `vulcania/build` — programmatic `build` and `pack` APIs (`@vulcania/build`)

## Requirements

- Bun or Node.js ≥ 26.9 (with `node:ffi`)
- SDL3 native libraries (via `npx vulcania download` or your system package manager)

## Documentation

See the [vulcania repository](https://github.com/krsbx/vulcania) and [docs](https://github.com/krsbx/vulcania/tree/main/docs).

## License

MIT
