/**
 * @vulcania/video — opt-in WebM/AV1/Opus video playback over
 * `libvulcania_video` (dav1d + opus + libwebm), rendered via Custom.
 * Intentionally not re-exported by the `vulcania` umbrella package.
 */
export { WebMVideoBackend } from "./backend/index.ts";
export {
  VideoErrorCode,
  VideoFit,
  VideoPixelFormat,
  VideoReadStatus,
  VideoState,
} from "./enums.ts";
export { VideoError } from "./error.ts";
export {
  AsyncVideoPlayer,
  BaseVideoPlayer,
  VideoPlayer,
} from "./player/index.ts";
export type {
  CloseVideoOptions,
  VideoBackend,
  VideoInfo,
  VideoPlayerContract,
  VideoPlayerOptions,
  VideoReadResult,
} from "./types.ts";
export { Video, type VideoProps } from "./widget.ts";
export {
  closeVideoAsync,
  openVideoAsync,
  readAudioChunkAsync,
  readVideoFrameAsync,
  seekVideoAsync,
  terminateVideoWorker,
  type VideoFramePayload,
  VideoWorkerOp,
  type WorkerRequest as VideoWorkerRequest,
  type WorkerResponse as VideoWorkerResponse,
} from "./workers/index.ts";
