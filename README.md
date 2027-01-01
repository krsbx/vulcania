# vulcania

A from-the-ground-up retained-mode GUI toolkit for Node and Bun, built
directly on SDL3 through runtime FFI — **no compiled addon, no build
step, no C of ours**. Your app is TypeScript; the only native pieces are
SDL's own libraries, loaded at runtime and shipped for you.

**Status:** the full roadmap is shipped — widgets with controlled /
uncontrolled state, flexbox layout, transitions and animation, text
input, multi-window, Canvas 2D + SVG, worker-thread tessellation, the
inspector devtools, hot reload (`vulcania dev`), audio, and an app
packing story for macOS / Windows / Linux on x64 and arm64.

```bash
npm install vulcania        # runtime + widgets + the `vulcania` CLI
```

## Hello, vulcania

```ts
import { App } from "vulcania";
import { Button, Flex, Label } from "vulcania";
import { FlexDirection, FlexJustify } from "vulcania/layout";

let count = 0;

const app = new App({
  title: "Hello vulcania",
  width: 360,
  height: 200,
});

await app.run((a) => {
  a.root.widget = Flex({
    direction: FlexDirection.Column,
    gap: 16,
    justifyContent: FlexJustify.Center,
    children: [
      Label({ text: `clicked ${count} times` }),
      Button({ children: [Label({ text: "click me" })], onClick: () => count++ }),
    ],
  });
});
```

Run it with either runtime — nothing to compile:

```bash
bun run app.ts        # bun:ffi
node app.ts           # node:ffi (Node ≥ 26.9)
```

The frame callback rebuilds the widget tree; the reconciler diffs it
against the last frame (keyed by `stableId`), the flexbox engine lays it
out, and the batched renderer draws it in ~6 FFI calls per frame —
10k widgets stay well inside a 60 fps budget.

## The CLI: dev + pack

`vulcania dev` hot-reloads your app: save a file and the running window
swaps to the new tree — uncontrolled state survives, because state lives
in the store keyed by `stableId`, not in module scope.

```bash
vulcania dev                # watch the config's entry
vulcania dev -i             # + the inspector in a browser tab
```

`vulcania pack` bundles the same entry into a distributable app per
platform — macOS `.app` (ad-hoc signed), Windows exe (version info +
icons), Linux portable folder + `install.sh` — on Bun `--compile` or
Node SEA backends. Native SDL libraries are fetched and bundled for
you; users install nothing.

```bash
vulcania pack               # per the platforms in vulcania.config.ts
```

Both read `vulcania.config.ts` (`defineConfig` from `@vulcania/cli`
gives you types and completion).

## What's in the box

| | |
| ----------------------------- | --------------------------------------------------------------- |
| Widgets                       | buttons, checkboxes/toggles/radio, sliders + range slider (keyboard included), text input + area, progress/meter, list (virtualized), canvas, custom painters |
| State                         | controlled + uncontrolled (`defaultValue`), pseudo-states (`_hover`, `_pressed`, …), style transitions with retargeting |
| Layout                        | flexbox port (wrap, lists, scroll) with a headless test harness |
| Windows                       | multi-window `App` shell; per-window renderer, state, and dispatchers |
| Drawing                       | batched GPU renderer (Metal / D3D12 / Vulkan via SDL), Canvas 2D context, SVG document subset, tessellation on a worker thread |
| Debugging                     | inspector devtools: live tree, click-to-select, resolved styles, frame graphs |
| Audio                         | push-model `AudioPlayer` over `SDL_AudioStream`, WAV parse/stream, tone generation |
| Video                         | opt-in WebM/AV1/Opus playback (`VideoPlayer`, `AsyncVideoPlayer`, `Video` widget) over `Vulcania_video` |
| Hardcore tiers                | the raw `sdl` / `image` / `ttf` / `mixer` bindings — 1000+ functions, everything FFI-expressible is reachable |

## Platforms

| OS      | Architectures | Backends                                    |
| ------- | ------------- | ------------------------------------------- |
| macOS   | arm64, x64    | Metal                                       |
| Windows | x64, arm64    | D3D12                                       |
| Linux   | x64, arm64    | Vulkan                                      |

Apps need Vulkan/D3D12/Metal (the GPU renderer backend); systems without
one are out of scope for now.

## Docs

- [ARCHITECTURE.md](./docs/ARCHITECTURE.md) — package tree and layering
- [RENDERING.md](./docs/RENDERING.md) — the renderer and Canvas/SVG
- [LAYOUT.md](./docs/LAYOUT.md) — the flexbox engine
- [HOT-RELOAD.md](./docs/HOT-RELOAD.md) — `vulcania dev` design
- [PACKING.md](./docs/PACKING.md) — the distribution story
- [AUDIO.md](./docs/AUDIO.md) — the audio stack
- [VIDEO.md](./docs/VIDEO.md) — opt-in WebM/AV1/Opus video playback
- [PLATFORM.md](./docs/PLATFORM.md) — the SDL3 decision
- [FFI.md](./docs/FFI.md) — the codegen and bindings
- [CONVENTIONS.md](./docs/CONVENTIONS.md) — how we write code here

## Developing vulcania

```bash
bun install
bun run vendor        # fetch the pinned SDL headers (once, after clone)
bun run build         # build every package
bun test              # headless suite incl. golden snapshots
bun run smoke         # load SDL3, print versions
bun run hello -- --selftest
```

The headers codegen parses are pinned as git submodules under `vendor/`,
so the generated bindings match one exact version of each library on
every machine and in CI:

| Submodule                | Pinned at                                |
| ------------------------ | ---------------------------------------- |
| `vendor/SDL`             | `release-3.4.18`                         |
| `vendor/SDL_image`       | `release-3.4.8`                          |
| `vendor/SDL_ttf`         | `release-3.2.2`                          |
| `vendor/SDL_mixer`       | `release-3.2.4`                          |
| `vendor/SDL_shadercross` | `1ff05be` (upstream has no release tags) |

- **`bun run vendor`** fetches the submodules shallowly and trims each
  to `include/` + its license via sparse-checkout. Plain Node + git —
  safe to run before `bun install`. Never use
  `git clone --recursive` / `git submodule update --recursive`: the
  nested submodules are GB-scale build inputs.
- **Submodules sit on a detached HEAD** (a pinned commit) — that's
  normal. To bump a pin, move it, run `bun run codegen:all`, and commit
  both together; update the matching file in
  [`licenses/`](./licenses) if its compiled-in components changed.
- **`VULCANIA_SDL3_INCLUDE`** overrides the submodules with one include
  dir exposing `SDL3/`, `SDL3_image/`, … (e.g. a system install).
- **The submodules are headers only.** Runtime libraries come from your
  system (`brew install sdl3 sdl3_image sdl3_ttf sdl3_mixer` on macOS)
  or from the repo releases — `bun run examples/download.ts` fetches
  them into `examples/ffi/`, where `examples/setup.ts` (preloaded via
  `bunfig.toml`) points the `VULCANIA_SDL3_*_PATH` env vars.

## License

vulcania is [MIT](./LICENSE) licensed. The prebuilt SDL libraries it
publishes and ships inside packed apps carry their own licences, listed
in [THIRD-PARTY-LICENSES.md](./THIRD-PARTY-LICENSES.md).
