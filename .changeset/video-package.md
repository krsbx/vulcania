---
"vulcania": minor
"@vulcania/video": minor
"@vulcania/build": minor
---

Add opt-in WebM/AV1/Opus video playback via `@vulcania/video`, re-exported from the umbrella package as `vulcania/video`.

- Add `@vulcania/video` over `Vulcania_video` (`dav1d` + `opus` + `libwebm`) with `VVID_*` C ABI (`WebMVideoBackend`, `VideoPlayer`, `AsyncVideoPlayer`, `BaseVideoPlayer`, `Video` widget, `VideoError`, and worker-backed decode helpers).
- Export `vulcania/video` subpath from `vulcania` and detect `Vulcania_video` in `@vulcania/build` packing.
- Add colocated unit tests, OS-neutral codegen output, and Linux CI test/selftest workflows.
- Add `@vulcania/video` README and update `vulcania`, root, and docs READMEs.
