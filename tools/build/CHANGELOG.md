# @vulcania/build

## 0.4.0

### Minor Changes

- 40f2bc2: Add opt-in WebM/AV1/Opus video playback via `@vulcania/video`, re-exported from the umbrella package as `vulcania/video`.

  - Add `@vulcania/video` over `Vulcania_video` (`dav1d` + `opus` + `libwebm`) with `VVID_*` C ABI (`WebMVideoBackend`, `VideoPlayer`, `AsyncVideoPlayer`, `BaseVideoPlayer`, `Video` widget, `VideoError`, and worker-backed decode helpers).
  - Export `vulcania/video` subpath from `vulcania` and detect `Vulcania_video` in `@vulcania/build` packing.
  - Add colocated unit tests, OS-neutral codegen output, and Linux CI test/selftest workflows.
  - Add `@vulcania/video` README and update `vulcania`, root, and docs READMEs.

## 0.3.0

No changes in this release.

## 0.2.1

### Patch Changes

- f378f2a: Skippable library downloads

## 0.2.0

### Minor Changes

- 10decea: - Drop CommonJS (`dist/cjs` / `"require"`) builds and flatten `dist/` so ESM `.js` and `.d.ts` outputs live side-by-side.
  - Copy `inspect.html` into `@vulcania/devtools` `dist/inspect/ui` during build so the inspector UI loads from built packages.
  - Add Windows and Linux ARM64 support (`@vulcania/build`, `@vulcania/cli`, `@vulcania/devtools`, `vulcania`): release archives gain `SDL3_windows-arm64.zip` and `SDL3_linux-arm64.tar.gz`; `setupFfiCopy` and `vulcania download` resolve them for arm64 targets, `vulcania pack` targets the host arch on ARM64 hosts, and `vulcania.config.ts` gains `architecture.linux` / `architecture.windows` overrides (SDL_shadercross stays x64/macOS only).
  - Improve `@vulcania/app` frame-loop performance: subtract frame work time from the ~60fps delay, skip `layoutFlex` when the widget tree, scroll state, and window size are unchanged, and avoid empty event array allocations.
  - Offload `@vulcania/devtools` inspector HTTP/SSE server and JSON serialization to a `node:worker_threads` worker (skipping frame/tree sampling when no clients are connected).
  - Add worker-thread async geometry helpers (`tessellatePathAsync`, `parseSvgDocumentAsync`, `terminateTessellationWorker`) to `@vulcania/tessellation` with zero-copy `Float32Array` transfer.
  - Support worker threads in `@vulcania/build` packing: detect `new Worker(new URL(..., import.meta.url))` entries, rewrite them to resolve from `VULCANIA_WORKERS_DIR` when packed, minify each worker into `Contents/Resources/workers` (macOS) or `workers/` (Linux/Windows), and inject `VULCANIA_WORKERS_DIR` at startup.

## 0.1.1

No changes in this release.
