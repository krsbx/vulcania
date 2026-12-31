/** How video frames fit inside the widget bounding box. */
export const VideoFit = {
  Contain: "contain",
  Cover: "cover",
  Fill: "fill",
} as const;

export type VideoFit = (typeof VideoFit)[keyof typeof VideoFit];

/** Current playback state of a VideoPlayer. */
export const VideoState = {
  Idle: "idle",
  Playing: "playing",
  Paused: "paused",
  Ended: "ended",
  Error: "error",
} as const;

export type VideoState = (typeof VideoState)[keyof typeof VideoState];

/** Typed failure codes surfaced by VideoBackend implementations. */
export const VideoErrorCode = {
  MissingDecoder: "missing-decoder",
  OpenFailed: "open-failed",
  DecodeError: "decode-error",
} as const;

export type VideoErrorCode =
  (typeof VideoErrorCode)[keyof typeof VideoErrorCode];

/** Read status matching VvidStatus in vendor/video/shim/vulcania_video.h. */
export const VideoReadStatus = {
  Ok: 0,
  Eof: 1,
  Error: -1,
} as const;

export type VideoReadStatus =
  (typeof VideoReadStatus)[keyof typeof VideoReadStatus];

/** Pixel format matching VvidPixelFormat in vulcania_video.h. */
export const VideoPixelFormat = {
  I420: 0,
  Rgba32: 1,
} as const;

export type VideoPixelFormat =
  (typeof VideoPixelFormat)[keyof typeof VideoPixelFormat];
