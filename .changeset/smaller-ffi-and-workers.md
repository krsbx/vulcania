---
"vulcania": minor
"@vulcania/image": minor
"@vulcania/audio": minor
---

Reduce SDL3 family macOS arm64 FFI bundle size by ~39% (`12.59 → 7.66 MiB`) with `MinSizeRel`, LTO, hidden visibility, `-Wl,-dead_strip`, and `strip -x` (zero feature/codec cuts).

- Add `@vulcania/image` (re-exported via `vulcania/image`) with background worker helpers for CPU/I/O-safe `SDL3_image` operations (`decodeImageAsync`, `decodeImageFromMemoryAsync`, `decodeSizedSvgAsync`, `loadImageTextureAsync`, `loadImageTextureFromMemoryAsync`, `saveImageAsync`, `loadAnimationAsync`, `probeImageFormatAsync`).
- Add `@vulcania/audio` background worker helpers (`parseWavAsync`, `generateToneAsync`, `loadMixAudioAsync`, `terminateAudioWorker`).
- Update READMEs for `@vulcania/image`, `@vulcania/audio`, and `vulcania`.
