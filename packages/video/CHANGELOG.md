# @vulcania/video

## 0.4.0

### Minor Changes

- 40f2bc2: Add opt-in WebM/AV1/Opus video playback via `@vulcania/video`, re-exported from the umbrella package as `vulcania/video`.

  - Add `@vulcania/video` over `Vulcania_video` (`dav1d` + `opus` + `libwebm`) with `VVID_*` C ABI (`WebMVideoBackend`, `VideoPlayer`, `AsyncVideoPlayer`, `BaseVideoPlayer`, `Video` widget, `VideoError`, and worker-backed decode helpers).
  - Export `vulcania/video` subpath from `vulcania` and detect `Vulcania_video` in `@vulcania/build` packing.
  - Add colocated unit tests, OS-neutral codegen output, and Linux CI test/selftest workflows.
  - Add `@vulcania/video` README and update `vulcania`, root, and docs READMEs.

### Patch Changes

- @vulcania/audio@0.4.0
  - @vulcania/bindings@0.4.0
  - @vulcania/core@0.4.0
  - @vulcania/gpu@0.4.0
  - @vulcania/layout@0.4.0
  - @vulcania/widgets@0.4.0
