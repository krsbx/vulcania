import { VideoPixelFormat } from "./enums.ts";

export function videoFrameByteSize(
  width: number,
  height: number,
  pixelFormat: VideoPixelFormat
): number {
  if (pixelFormat === VideoPixelFormat.I420) {
    const uvW = (width + 1) >> 1;
    const uvH = (height + 1) >> 1;
    return width * height + 2 * uvW * uvH;
  }

  return width * height * 4;
}
