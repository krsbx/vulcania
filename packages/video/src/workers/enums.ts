export const VideoWorkerOp = {
  Open: "open",
  ReadVideo: "read-video",
  ReadAudio: "read-audio",
  Seek: "seek",
  Close: "close",
} as const;

export type VideoWorkerOp = (typeof VideoWorkerOp)[keyof typeof VideoWorkerOp];