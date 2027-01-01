# @vulcania/audio

## 0.4.0

### Patch Changes

- @vulcania/bindings@0.4.0

## 0.3.0

### Minor Changes

- 61ac829: Reduce SDL3 family macOS arm64 FFI bundle size by ~39% (`12.59 → 7.66 MiB`) with `MinSizeRel`, LTO, hidden visibility, `-Wl,-dead_strip`, and `strip -x` (zero feature/codec cuts).

  - Add `@vulcania/image` (re-exported via `vulcania/image`) with background worker helpers for CPU/I/O-safe `SDL3_image` operations (`decodeImageAsync`, `decodeImageFromMemoryAsync`, `decodeSizedSvgAsync`, `loadImageTextureAsync`, `loadImageTextureFromMemoryAsync`, `saveImageAsync`, `loadAnimationAsync`, `probeImageFormatAsync`).
  - Add `@vulcania/audio` background worker helpers (`parseWavAsync`, `generateToneAsync`, `loadMixAudioAsync`, `terminateAudioWorker`).
  - Update READMEs for `@vulcania/image`, `@vulcania/audio`, and `vulcania`.

### Patch Changes

- @vulcania/bindings@0.3.0

## 0.2.1

### Patch Changes

- @vulcania/bindings@0.2.1

## 0.2.0

### Minor Changes

- 10decea: - Drop CommonJS (`dist/cjs` / `"require"`) builds and flatten `dist/` so ESM `.js` and `.d.ts` outputs live side-by-side.
  - Copy `inspect.html` into `@vulcania/devtools` `dist/inspect/ui` during build so the inspector UI loads from built packages.
  - Add Windows and Linux ARM64 support (`@vulcania/build`, `@vulcania/cli`, `@vulcania/devtools`, `vulcania`): release archives gain `SDL3_windows-arm64.zip` and `SDL3_linux-arm64.tar.gz`; `setupFfiCopy` and `vulcania download` resolve them for arm64 targets, `vulcania pack` targets the host arch on ARM64 hosts, and `vulcania.config.ts` gains `architecture.linux` / `architecture.windows` overrides (SDL_shadercross stays x64/macOS only).
  - Improve `@vulcania/app` frame-loop performance: subtract frame work time from the ~60fps delay, skip `layoutFlex` when the widget tree, scroll state, and window size are unchanged, and avoid empty event array allocations.
  - Offload `@vulcania/devtools` inspector HTTP/SSE server and JSON serialization to a `node:worker_threads` worker (skipping frame/tree sampling when no clients are connected).
  - Add worker-thread async geometry helpers (`tessellatePathAsync`, `parseSvgDocumentAsync`, `terminateTessellationWorker`) to `@vulcania/tessellation` with zero-copy `Float32Array` transfer.
  - Support worker threads in `@vulcania/build` packing: detect `new Worker(new URL(..., import.meta.url))` entries, rewrite them to resolve from `VULCANIA_WORKERS_DIR` when packed, minify each worker into `Contents/Resources/workers` (macOS) or `workers/` (Linux/Windows), and inject `VULCANIA_WORKERS_DIR` at startup.

### Patch Changes

- Updated dependencies [10decea]
  - @vulcania/bindings@0.2.0

## 0.1.1

### Patch Changes

- @vulcania/bindings@0.1.1
