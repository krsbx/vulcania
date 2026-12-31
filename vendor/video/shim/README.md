# `vendor/video/shim` — `libvulcania_video`

Single flat C ABI wrapping the three permissive BSD submodules in `vendor/video/`:

- **`libwebm`** (BSD-3-Clause) — WebM/Matroska demuxer (`mkvparser`)
- **`dav1d`** (BSD-2-Clause) — AV1 video decoder
- **`opus`** (BSD-3-Clause) — Opus audio decoder → interleaved `S16LE` PCM

## Header (`vulcania_video.h`)

Pure C header designed for `tools/codegen` (zero callbacks, zero struct-by-value returns, zero exposed third-party structs).

The optional `@vulcania/video-ffmpeg` plugin can implement this exact same header against dynamically linked LGPL FFmpeg.

## Building (CI / full checkout)

Dev checkouts keep sparse-checked-out headers only (`bun run vendor`). CI builds with full checkouts:

1. Build static `dav1d` via Meson (`--default-library=static -Denable_tools=false -Denable_tests=false --prefix=<dav1d-prefix>`).
2. Configure and build this directory:
   ```sh
   cmake -B build -DDAV1D_PREFIX=<dav1d-prefix>
   cmake --build build --config Release
   ```

Output: `libvulcania_video.dylib` (macOS), `libvulcania_video.so` (Linux), `vulcania_video.dll` (Windows).
