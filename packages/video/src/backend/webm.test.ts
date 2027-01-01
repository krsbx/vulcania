import { beforeEach, describe, expect, mock, test } from "bun:test";
import {
  VideoErrorCode,
  VideoPixelFormat,
  VideoReadStatus,
} from "../enums.ts";
import { VideoError } from "../error.ts";
import type { VulcaniaVideo } from "../generated/types.ts";

const FAKE_HANDLE = {} as VulcaniaVideo;

const mockVideo = {
  VVID_Open: mock(() => FAKE_HANDLE as VulcaniaVideo | null),
  VVID_LastError: mock(() => ""),
  VVID_Width: mock(() => 640),
  VVID_Height: mock(() => 360),
  VVID_DurationMs: mock(() => 5000),
  VVID_PixelFormat: mock(() => VideoPixelFormat.I420 as number),
  VVID_HasAudio: mock(() => 1),
  VVID_AudioSampleRate: mock(() => 48000),
  VVID_AudioChannels: mock(() => 2),
  VVID_ReadVideo: mock(
    (opts: { out_pts_ms: Float64Array; out_bytes: Int32Array }) => {
      opts.out_pts_ms[0] = 33.3;
      opts.out_bytes[0] = 345600;
      return VideoReadStatus.Ok as number;
    }
  ),
  VVID_ReadAudio: mock(
    (opts: { out_pts_ms: Float64Array; out_bytes: Int32Array }) => {
      opts.out_pts_ms[0] = 20;
      opts.out_bytes[0] = 3840;
      return VideoReadStatus.Ok as number;
    }
  ),
  VVID_Seek: mock(() => VideoReadStatus.Ok as number),
  VVID_Close: mock(() => {}),
};

mock.module("../bindings/bun.ts", () => ({
  videoRaw: mockVideo,
  video: mockVideo,
}));

mock.module("../bindings/node.ts", () => ({
  videoRaw: mockVideo,
  video: mockVideo,
}));

const { WebMVideoBackend } = await import("./webm.ts");

function resetMocks(): void {
  for (const fn of Object.values(mockVideo)) {
    fn.mockClear();
  }
  mockVideo.VVID_Open.mockImplementation(() => FAKE_HANDLE);
  mockVideo.VVID_LastError.mockImplementation(() => "");
  mockVideo.VVID_DurationMs.mockImplementation(() => 5000);
  mockVideo.VVID_HasAudio.mockImplementation(() => 1);
  mockVideo.VVID_ReadVideo.mockImplementation(
    (opts: { out_pts_ms: Float64Array; out_bytes: Int32Array }) => {
      opts.out_pts_ms[0] = 33.3;
      opts.out_bytes[0] = 345600;
      return VideoReadStatus.Ok;
    }
  );
  mockVideo.VVID_ReadAudio.mockImplementation(
    (opts: { out_pts_ms: Float64Array; out_bytes: Int32Array }) => {
      opts.out_pts_ms[0] = 20;
      opts.out_bytes[0] = 3840;
      return VideoReadStatus.Ok;
    }
  );
  mockVideo.VVID_Seek.mockImplementation(() => VideoReadStatus.Ok);
}

describe("WebMVideoBackend", () => {
  beforeEach(resetMocks);

  test("open returns stream metadata and normalizes negative duration", () => {
    const backend = new WebMVideoBackend();
    expect(backend.name).toBe("webm-av1-opus");

    const info = backend.open("demo.webm");
    expect(info).toEqual({
      width: 640,
      height: 360,
      pixelFormat: VideoPixelFormat.I420,
      durationMs: 5000,
      hasAudio: true,
      audioSampleRate: 48000,
      audioChannels: 2,
    });

    mockVideo.VVID_DurationMs.mockImplementation(() => -1);
    mockVideo.VVID_HasAudio.mockImplementation(() => 0);
    const live = backend.open("live.webm");
    expect(live.durationMs).toBeNull();
    expect(live.hasAudio).toBe(false);
    expect(mockVideo.VVID_Close).toHaveBeenCalledTimes(1);
  });

  test("open throws VideoError on null handle", () => {
    mockVideo.VVID_Open.mockImplementation(() => null);
    mockVideo.VVID_LastError.mockImplementation(() => "invalid header");
    const backend = new WebMVideoBackend();

    expect(() => backend.open("bad.webm")).toThrow(VideoError);
    try {
      backend.open("bad.webm");
    } catch (err) {
      expect(err).toBeInstanceOf(VideoError);
      expect((err as VideoError).code).toBe(VideoErrorCode.OpenFailed);
      expect((err as VideoError).message).toBe("invalid header");
    }
  });

  test("readVideo and readAudio return pts/bytes and throw before open or on error", () => {
    const backend = new WebMVideoBackend();
    const buf = new Uint8Array(16);

    expect(() => backend.readVideo(buf)).toThrow(VideoError);
    expect(() => backend.readAudio(buf)).toThrow(VideoError);

    backend.open("demo.webm");
    expect(backend.readVideo(buf)).toEqual({
      status: VideoReadStatus.Ok,
      ptsMs: 33.3,
      bytes: 345600,
    });
    expect(backend.readAudio(buf)).toEqual({
      status: VideoReadStatus.Ok,
      ptsMs: 20,
      bytes: 3840,
    });

    mockVideo.VVID_ReadVideo.mockImplementation(() => VideoReadStatus.Error);
    mockVideo.VVID_LastError.mockImplementation(() => "dav1d error");
    expect(() => backend.readVideo(buf)).toThrow("dav1d error");

    mockVideo.VVID_ReadAudio.mockImplementation(() => VideoReadStatus.Error);
    mockVideo.VVID_LastError.mockImplementation(() => "opus error");
    expect(() => backend.readAudio(buf)).toThrow("opus error");
  });

  test("seek is noop before open, succeeds after open, and throws on error", () => {
    const backend = new WebMVideoBackend();
    backend.seek(100);
    expect(mockVideo.VVID_Seek).not.toHaveBeenCalled();

    backend.open("demo.webm");
    backend.seek(250);
    expect(mockVideo.VVID_Seek).toHaveBeenCalledWith({
      v: FAKE_HANDLE,
      pts_ms: 250,
    });

    mockVideo.VVID_Seek.mockImplementation(() => VideoReadStatus.Error);
    mockVideo.VVID_LastError.mockImplementation(() => "seek failed");
    expect(() => backend.seek(500)).toThrow("seek failed");
  });

  test("close is idempotent", () => {
    const backend = new WebMVideoBackend();
    backend.close();
    expect(mockVideo.VVID_Close).not.toHaveBeenCalled();

    backend.open("demo.webm");
    backend.close();
    backend.close();
    expect(mockVideo.VVID_Close).toHaveBeenCalledTimes(1);
  });
});