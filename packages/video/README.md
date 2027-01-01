# @vulcania/video

Opt-in WebM/AV1/Opus video playback for [vulcania](https://github.com/krsbx/vulcania), backed by `Vulcania_video` (`dav1d` + `opus` + `libwebm`) and rendered via `@vulcania/widgets`' `Custom` widget.

Supports both synchronous decoding (`VideoPlayer`) and worker-backed async decoding with bounded prefetch queues (`AsyncVideoPlayer`). GPU texture uploads always happen on the main thread.

## Install

```bash
bun add @vulcania/video
# or
npm install @vulcania/video
```

Also re-exported from the umbrella package as `vulcania/video`.

## Usage

```ts
import { AsyncVideoPlayer, terminateVideoWorker, Video } from "@vulcania/video";

const player = new AsyncVideoPlayer({ loop: true });
await player.open("./demo.webm");
player.play();

// Inside your view:
Video({ player });

// After App.run() returns (SDL_Quit() has already run):
player.close({ destroySdl: false });
await terminateVideoWorker();
```

## Exports

- Players: `VideoPlayer`, `AsyncVideoPlayer`, `BaseVideoPlayer`
- Backend: `WebMVideoBackend`
- Widget: `Video` (`VideoProps`)
- Errors: `VideoError` (`VideoErrorCode`)
- Workers: `openVideoAsync`, `readVideoFrameAsync`, `readAudioChunkAsync`, `seekVideoAsync`, `closeVideoAsync`, `terminateVideoWorker`, `VideoWorkerOp`, `VideoFramePayload`, `VideoWorkerRequest`, `VideoWorkerResponse`
- Enums: `VideoFit`, `VideoState`, `VideoPixelFormat`, `VideoReadStatus`, `VideoErrorCode`
- Types: `VideoBackend`, `VideoInfo`, `VideoPlayerContract`, `VideoPlayerOptions`, `VideoReadResult`, `CloseVideoOptions`

Custom backends (for example, a separate LGPL `@vulcania/video-ffmpeg` plugin) can implement `VideoBackend` and be passed via `new VideoPlayer({ backend })`.

## Environment Variables

- `VULCANIA_VIDEO_PATH` — explicit path to `libVulcania_video.{dylib,so}` or `Vulcania_video.dll`

## Requirements

- Bun or Node.js ≥ 26.9 (with `node:ffi`)
- SDL3 native library
- `Vulcania_video` companion library (`libVulcania_video.{dylib,so}` / `Vulcania_video.dll`)

## Documentation

See the [vulcania repository](https://github.com/krsbx/vulcania) and [video architecture docs](https://github.com/krsbx/vulcania/blob/main/docs/VIDEO.md).

## License

MIT
