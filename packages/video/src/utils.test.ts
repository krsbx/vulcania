import { describe, expect, test } from "bun:test";
import { VideoPixelFormat } from "./enums.ts";
import { videoFrameByteSize } from "./utils.ts";

describe("videoFrameByteSize", () => {
  test("computes I420 byte size for even dimensions", () => {
    expect(videoFrameByteSize(640, 360, VideoPixelFormat.I420)).toBe(345600);
  });

  test("rounds odd dimensions up for chroma planes in I420", () => {
    // Y = 5*3 = 15, UV = 3*2 each = 6*2 = 12 => 27
    expect(videoFrameByteSize(5, 3, VideoPixelFormat.I420)).toBe(27);
  });

  test("computes RGBA32 byte size", () => {
    expect(videoFrameByteSize(640, 360, VideoPixelFormat.Rgba32)).toBe(921600);
  });
});