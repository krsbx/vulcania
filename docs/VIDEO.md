# @vulcania/video — opt-in WebM / AV1 / Opus playback

Status: **shipped** (`vulcania/video` subpath, not in main `vulcania` barrel).
Core `vulcania` stays 100% MIT, zero-LGPL, and video-agnostic;
`Vulcania_video` is auto-detected by `detectLibraries()` so non-video apps pay
zero bundle size.

## Architecture

- **Single companion library (`libVulcania_video.{dylib,so}`, `Vulcania_video.dll`)** built
  from `vendor/video/shim/` statically linking three permissive BSD
  submodules pinned in `version.lock`:
  - `dav1d` `1.6.0` (BSD-2-Clause) — AV1 video decoder
  - `opus` `v1.6.1` (BSD-3-Clause) — Opus audio decoder
  - `libwebm` `libwebm-1.0.0.32` (BSD-3-Clause + WebM patent grant) — WebM demuxer
- **Optional MP4 / H.264 / HEVC / AAC later:** separate `@vulcania/video-ffmpeg`
  plugin implementing `VideoBackend` against dynamically linked LGPL FFmpeg
  (no FFmpeg in `vendor/*`).
- **Decoupled rendering:** renders through `@vulcania/widgets`' `Custom`
  widget (`ctx: PaintContext` + `node: LayoutNode`) — zero changes to
  `@vulcania/layout`, `@vulcania/paint`, or `@vulcania/gpu`.
- **Main-thread texture upload:** SDL3 renderer/texture calls
  (`SDL_CreateTextureWithProperties`, `SDL_UpdateYUVTexture`,
  `SDL_UpdateTexture`) stay on the main thread. Demux/decode runs off-thread
  via `packages/video/src/workers/` and `AsyncVideoPlayer`.

## Package layout

```
packages/video/ (@vulcania/video — re-exported as vulcania/video)
  scripts/
    codegen.ts            # reuses tools/codegen generateTarget() on vulcania_video.h
  src/
    enums.ts              # VideoFit, VideoState, VideoErrorCode, VideoReadStatus, VideoPixelFormat
    error.ts              # VideoError extends Error (code, cause)
    types.ts              # pure interfaces: VideoBackend, VideoInfo, VideoReadResult, ...
    utils.ts              # videoFrameByteSize
    fit.ts                # computeFitRect (contain / cover / fill)
    widget.ts             # Video() wrapping Custom
    index.ts              # minimal public barrel (no codegen/raw FFI leaks)
    backend/
      index.ts
      webm.ts             # WebMVideoBackend over Vulcania_video
    bindings/
      index.ts            # runtime-split lazy loader (bun / node)
      bun.ts              # bun:ffi + @vulcania/bindings/bun-dialect
      node.ts             # node:ffi + @vulcania/bindings/string-returns
      path.ts             # resolveDylib + VULCANIA_VIDEO_PATH override
    player/
      index.ts            # VideoPlayer (clock sync, seek/loop, @vulcania/audio)
      utils.ts            # createStreamingTexture, updateVideoTexture
    generated/            # codegen output from vendor/video/shim/vulcania_video.h
```

## Public API

- Classes: `AsyncVideoPlayer`, `BaseVideoPlayer`, `VideoPlayer`, `WebMVideoBackend`, `VideoError`
- Widget: `Video` (`VideoProps`)
- Workers: `openVideoAsync`, `readVideoFrameAsync`, `readAudioChunkAsync`, `seekVideoAsync`, `closeVideoAsync`, `terminateVideoWorker`, `VideoWorkerOp`
- Enums: `VideoErrorCode`, `VideoFit`, `VideoPixelFormat`, `VideoReadStatus`, `VideoState`
- Types: `CloseVideoOptions`, `VideoBackend`, `VideoInfo`, `VideoPlayerContract`, `VideoPlayerOptions`, `VideoReadResult`, `VideoFramePayload`, `VideoWorkerRequest`, `VideoWorkerResponse`

Low-level bindings (`video`, `videoRaw`, `videoDefs`, `createVideoFunctions`)
and internal helpers (`computeFitRect`, `videoFrameByteSize`) are intentionally
not re-exported from the main barrel.

## Build & release (6 targets)

Workflow: [`.github/workflows/build-video.yml`](../.github/workflows/build-video.yml)

| Target          | Runner              | Asset                              |
| --------------- | ------------------- | ---------------------------------- |
| `linux`         | `ubuntu-24.04`      | `Vulcania_video_linux.tar.gz`      |
| `linux-arm64`   | `ubuntu-24.04-arm`  | `Vulcania_video_linux-arm64.tar.gz`|
| `macos-arm64`   | `macos-15`          | `Vulcania_video_macos-arm64.tar.gz`|
| `macos-x64`     | `macos-15` (x86_64) | `Vulcania_video_macos-x64.tar.gz`  |
| `windows`       | `windows-latest`    | `Vulcania_video_windows.zip`       |
| `windows-arm64` | `windows-11-arm`    | `Vulcania_video_windows-arm64.zip` |

Every release archive includes the single consolidated notice file
[licenses/Vulcania_video-THIRD-PARTY-LICENSES.md](../licenses/Vulcania_video-THIRD-PARTY-LICENSES.md).

## Running the example

```sh
VULCANIA_VIDEO_PATH=/path/to/libVulcania_video.dylib bun run examples/video.ts
VULCANIA_VIDEO_PATH=/path/to/libVulcania_video.dylib bun run examples/video.ts --selftest
```

- Reference asset: [examples/assets/demo.webm](../examples/assets/demo.webm)
  (640×360, 30fps, 5.01s, 8-bit I420 AV1 + 48 kHz stereo Opus).
- **Teardown after `App.run()`:** `App.teardown()` calls `SDL_Quit()`,
  destroying renderer textures and the SDL audio subsystem. Pass
  `player.close({ destroySdl: false })` after `await app.run(...)` returns.

## Why this beat the alternatives

- **Zero-shim OS native FFI** — 3 OS-specific backends (AVFoundation,
  Media Foundation, GStreamer) mean 3× bugs and inconsistent codec support
  across Windows N/KN and Linux distros.
- **FFmpeg in core** — pulls LGPL + patent obligations into the default
  package; better as an optional `@vulcania/video-ffmpeg` plugin.
- **WASM (`dav1d.wasm` + `opus.wasm`)** — extra runtime/copy layer, slower
  without native SIMD, pthread/Worker friction in SEA bundles.
- **Cisco OpenH264** — Constrained Baseline only, video-only, no demuxer.
- **Dawn / wgpu** — graphics API only, no demuxer or video decoder.

## Remaining follow-ups

- Optional `@vulcania/video-ffmpeg` plugin implementing `VideoBackend` against
  dynamically linked LGPL FFmpeg (single MIT C shim, outside umbrella).
- Windows ARM64 NEON asm (currently `-Denable_asm=false` to avoid
  `gas-preprocessor.pl` + perl).
