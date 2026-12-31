import { describe, expect, it } from "bun:test";
import { VideoWorkerOp } from "./enums.ts";

describe("VideoWorkerOp", () => {
  it("defines expected operation strings", () => {
    expect(VideoWorkerOp).toEqual({
      Open: "open",
      ReadVideo: "read-video",
      ReadAudio: "read-audio",
      Seek: "seek",
      Close: "close",
    });
  });
});