# Architecture

## Monorepo layout

Bun workspaces (`packages/*`), one package per layer:

```
packages/
  bindings/     @vulcania/bindings      Native entry points (see FFI.md). The ONLY
                                     package allowed to dlopen native code.
  gpu/          @vulcania/gpu           Batched renderer: geometry → SDL_Vertex
                                     buffers → SDL_RenderGeometry (see RENDERING.md).
  layout/       @vulcania/layout        Flexbox engine. Pure TS.
  tessellation/ @vulcania/tessellation  Vector geometry: Path2D, curve
                                     flattening, ear-clip triangulation
                                     (hole bridging), SVG path/document
                                     parsing. Pure TS (see RENDERING.md).
  core/         @vulcania/core          Shared contracts: widget tree + interaction
                                     payloads, StateStore, design tokens,
                                     InteractionStates. Pure TS.
  interactions/ @vulcania/interactions  Event-fed dispatchers (pointer, focus,
                                     scroll) + hit-test. Pure TS.
  animation/    @vulcania/animation     Style animation engine: AnimationManager
                                     (transitions), easings, packed-color
                                     interpolation. Pure TS.
  fonts/        @vulcania/fonts         Font registry: named font descriptors
                                     (path + size) materialized per renderer
                                     as TtfFont instances.
  paint/        @vulcania/paint         Generic rendering engine: paintTree walk,
                                     Painter/TextPainter surfaces, style
                                     resolution, fill/shape/shadow primitives.
                                     Pure TS.
  widgets/      @vulcania/widgets       Widget factories (incl. net-new TextArea,
                                     the virtualized List, the Flex preset,
                                     the RangeSlider), reconciler, per-widget
                                     painters (co-located with each widget),
                                     painter registry, headless harness. Pure TS.
  app/          @vulcania/app           The application shell: multi-window App
                                     (SDL init, window registry, event decode
                                     + window routing, the run loop) and the
                                     per-window toolkit stack.
  audio/        @vulcania/audio         Push-model audio: AudioPlayer over
                                     SDL_AudioStream (JS pushes PCM, SDL's
                                     device thread drains in C), WAV
                                     parser, tone generator (see AUDIO.md).
examples/                            Sample apps (hello, showcase, gallery,
                                     dashboard).
tools/codegen/                       Clang AST → FFI tables (bun:ffi / node:ffi)
                                     + constants, from real C headers
                                     (parser ported from flying-pan).
tools/build/   @vulcania/build        Builds every publishable package and
                                     packs user apps: tsdown bundler +
                                     Bun compile / Node SEA backends,
                                     per-platform packers (see PACKING.md).
tools/cli/     @vulcania/cli         CLI (`vulcania`) wrapping @vulcania/build
                                     and @vulcania/devtools: config loader,
                                     `download`, `pack` and `dev` commands.
                                     `dev` is the hot-reload server: module
                                     hooks (Node registerHooks / Bun.plugin)
                                     + import-graph watching (see
                                     HOT-RELOAD.md).
tools/devtools/ @vulcania/devtools   Developer tooling: the FFI dylib setup
                                     helpers (setupFfiCopy) and the live
                                     inspector (node:http + SSE over the
                                     App.onFrameEnd / AppWindow.paintOverlay
                                     seams — dual-runtime, no Bun.serve).
tools/shared/                        Shared constants and host helpers
                                     (`enums.ts`, `host.ts`), inlined into
                                     `build` and `devtools` at build time.
docs/                                These documents.
```

Planned packages (see ROADMAP.md): `@vulcania/platform` (window/input
lifecycle). Everything else in the tree has landed.

## The layering rule

**`layout` is pure TypeScript** — no FFI, no native code, no window.
**`widgets` never imports `@vulcania/bindings`** — its SDL-adjacent needs go
through `@vulcania/gpu` or injectable seams (clipboard). `bindings` is the only
package that dlopens native code.

Concretely:

| Package              | May import                                                                    | Never imports                                        |
| -------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------- |
| `bindings`           | `bun:ffi` / `node:ffi` dlopen tables + runtime split (escape hatch: `sdlRaw`) | anything else in the repo                            |
| `gpu`                | `bindings` (SDL calls)                                                        | `layout`, `core`, `interactions`, `paint`, `widgets` |
| `layout`             | nothing (pure TS)                                                             | everything                                           |
| `core`               | `layout`                                                                      | `interactions`, `paint`, `widgets`, `bindings`       |
| `tessellation`       | `layout` (Coordinate2D)                                                       | everything above `layout`                            |
| `interactions`       | `layout`, `core`                                                              | `paint`, `widgets`, `bindings`                       |
| `paint`              | `layout`, `core`, `tessellation`, `gpu` types                                 | `interactions`, `widgets`, `bindings`                |
| `fonts`              | `gpu` (TtfFont per renderer)                                                  | `layout`, `core`, and the toolkit above              |
| `widgets`            | `layout`, `core`, `interactions`, `paint`, injectable seams (clipboard)       | `bindings`                                           |
| `app`                | everything (the application layer: bindings, gpu, and the toolkit)            | nothing — it is the top                              |
| `platform` (planned) | `bindings`                                                                    | `gpu`, `layout`, and the toolkit layers              |
| `devtools`           | any package (it's tooling)                                                    | — but is optional at runtime                         |
| `tools/build`        | any package (build-time tooling)                                              | — nothing ships it at runtime                        |
| `tools/cli`          | `@vulcania/build`, `@vulcania/devtools`, `@vulcania/app` (types only)         | — CLI wrapper, never imported by toolkit packages    |

Dependencies point strictly downward (`widgets → paint → core → layout`);
no cycles. Per-widget painters live **with their widgets**
(`widgets/<name>/paint.ts`) and are injected into the generic engine
through `PaintContext.painters` — that inversion is what keeps paint
widget-agnostic despite painters needing widget internals (text-input
editing state, slider geometry).

This is enforced by an ESLint `no-restricted-imports` rule per package, not by
convention. The payoff: `bun test packages/layout` runs the entire flexbox
engine with no window, no GPU, no native code — this is the property
flying-pan lacks and it is the foundation of headless snapshot testing.

## Frame loop

JS-driven; SDL3 requires the main thread for video/events. The shell
lives in `@vulcania/app` — `App.run(frameBody)` polls + decodes events,
routes them by `windowID`, runs the app body (which assigns each
window's widget), then per window reconciles → lays out → dispatches →
ticks the animation clock → paints. The gallery and dashboard run
through it; the gallery remains the reference for the widget/paint
side:

```
while (running):
  while (SDL_PollEvent):               # decode SDL events → typed events
    pointerEvents / keyboardEvents     # (down/up/move, keys, chars)
  if (dirty): tree = rebuild()         # declarative rebuild on state change
  reconciled = reconciler.diff(tree)   # stableIds, identity short-circuit
  root = layoutFlex(reconciled)        # pure TS → LayoutNode tree
  pointer.dispatch(events)             # hover/press/click + drag capture
  focus.dispatch(events)               # focus, key/char routing
  animations.tick(t)                   # the transition clock (@vulcania/animation)
  paintTree(ctx, root)                 # queues batches; overlay + phases
  gpu.present()
```

Per frame the FFI count is constant **per texture batch** (see
RENDERING.md) — it does not scale with widget count.

### Dispatchers

Pointer (hover/press/click/drag), focus (click-to-focus, tab cycling,
key/char routing) and scroll (wheel → nearest scrollable ancestor,
clamped bounds, velocity coasting) are event-fed dispatchers in
`@vulcania/interactions`: the app decodes SDL events into typed events
and feeds them per frame. Pure TypeScript — headless-testable, never touch
SDL themselves; their contracts (payloads, key/mouse enums, StateStore,
InteractionStates) come from `@vulcania/core`.

### GC discipline

Vertex/index buffers are **preallocated and reused** (grown by doubling);
text runs are cached per unique string as GPU textures. Steady-state
per-frame allocation is the batch views at flush only.

## Threading model

- The UI loop runs on the main thread (JS thread) — required by macOS and
  simplest everywhere else.
- Heavy non-UI work (file IO, network) stays in normal JS async land.
- SDL owns its internal threads (audio callback, etc.) and never calls back
  into JS from them; everything above the bindings is single-threaded JS.

## Design decisions carried over from flying-pan

- **Declarative rebuild model** — user rebuilds the widget tree each frame;
  reconciler diffs and preserves state by `stableId`.
- **Single-object params** everywhere, except adapters that intentionally
  mirror web APIs (`CanvasContext`).
- **Fail loud** in render/FFI/stateful paths; no defensive recovery.
- **docs-as-code** — every subsystem gets a doc in `docs/` that is the
  authoritative reference, updated with the code.
