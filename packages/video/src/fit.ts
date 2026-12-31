import { VideoFit } from "./enums.ts";
import type { ComputeFitRectOptions, VideoRect } from "./types.ts";

/**
 * Compute destination draw rect for a video frame inside a widget box.
 * Preserves aspect ratio for `contain` and `cover`; stretches for `fill`.
 */
export function computeFitRect(options: ComputeFitRectOptions): VideoRect {
  const { boxX, boxY, boxWidth, boxHeight, videoWidth, videoHeight, fit } =
    options;

  if (
    boxWidth <= 0 ||
    boxHeight <= 0 ||
    videoWidth <= 0 ||
    videoHeight <= 0 ||
    fit === VideoFit.Fill
  ) {
    return { x: boxX, y: boxY, w: boxWidth, h: boxHeight };
  }

  const videoAspect = videoWidth / videoHeight;
  const boxAspect = boxWidth / boxHeight;

  let w: number;
  let h: number;

  if (fit === VideoFit.Contain) {
    if (videoAspect > boxAspect) {
      w = boxWidth;
      h = boxWidth / videoAspect;
    } else {
      h = boxHeight;
      w = boxHeight * videoAspect;
    }
  } else {
    if (videoAspect > boxAspect) {
      h = boxHeight;
      w = boxHeight * videoAspect;
    } else {
      w = boxWidth;
      h = boxWidth / videoAspect;
    }
  }

  return {
    x: boxX + (boxWidth - w) / 2,
    y: boxY + (boxHeight - h) / 2,
    w,
    h,
  };
}
