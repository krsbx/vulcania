import type { VideoErrorCode } from "./enums.ts";

export class VideoError extends Error {
  public readonly code: VideoErrorCode;

  public constructor(
    code: VideoErrorCode,
    message: string,
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = "VideoError";
    this.code = code;
  }
}