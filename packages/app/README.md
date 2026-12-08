# @vulcania/app

Application shell for [vulcania](https://github.com/krsbx/vulcania): multi-window `App`, SDL3 event decoding, and the retained-mode run loop.

This is the top-level runtime package that wires together `@vulcania/bindings`, `@vulcania/gpu`, `@vulcania/fonts`, `@vulcania/layout`, `@vulcania/interactions`, `@vulcania/animation`, `@vulcania/paint`, and `@vulcania/widgets`.

## Install

```bash
bun add @vulcania/app @vulcania/widgets
# or
npm install @vulcania/app @vulcania/widgets
```

## Quick Start

```ts
import { App } from "@vulcania/app";
import { Flex, Label } from "@vulcania/widgets";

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

## Exports

- `App`, `AppOptions`, `AppMetadata`, `setAppMetadata` — application lifecycle, window registry, and main loop
- `AppWindow`, `AppWindowOptions` — per-window renderer, font manager, reconciler, state store, and input dispatchers
- `EventDecoder`, `DecodedEvents`, `CloseRequest` — SDL3 event decoding and window routing

## Requirements

- Bun or Node.js ≥ 26.9 (with `node:ffi`)
- SDL3 native libraries (install via system package manager or `npx @vulcania/cli download`)

## Documentation

See the [vulcania repository](https://github.com/krsbx/vulcania) and [docs](https://github.com/krsbx/vulcania/tree/main/docs).

## License

MIT
