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
  vvid_open: mock(() => FAKE_HANDLE as VulcaniaVideo | null),
  vvid_last_error: mock(() => ""),
  vvid_width: mock(() => 640),
  vvid_height: mock(() => 360),
  vvid_duration_ms: mock(() => 5000),
  vvid_pixel_format: mock(() => VideoPixelFormat.I420 as number),
  vvid_has_audio: mock(() => 1),
  vvid_audio_sample_rate: mock(() => 48000),
  vvid_audio_channels: mock(() => 2),
  vvid_read_video: mock(
    (opts: { out_pts_ms: Float64Array; out_bytes: Int32Array }) => {
      opts.out_pts_ms[0] = 33.3;
      opts.out_bytes[0] = 345600;
      return VideoReadStatus.Ok as number;
    }
  ),
  vvid_read_audio: mock(
    (opts: { out_pts_ms: Float64Array; out_bytes: Int32Array }) => {
      opts.out_pts_ms[0] = 20;
      opts.out_bytes[0] = 3840;
      return VideoReadStatus.Ok as number;
    }
  ),
  vvid_seek: mock(() => VideoReadStatus.Ok as number),
  vvid_close: mock(() => {}),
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
  mockVideo.vvid_open.mockImplementation(() => FAKE_HANDLE);
  mockVideo.vvid_last_error.mockImplementation(() => "");
  mockVideo.vvid_duration_ms.mockImplementation(() => 5000);
  mockVideo.vvid_has_audio.mockImplementation(() => 1);
  mockVideo.vvid_read_video.mockImplementation(
    (opts: { out_pts_ms: Float64Array; out_bytes: Int32Array }) => {
      opts.out_pts_ms[0] = 33.3;
      opts.out_bytes[0] = 345600;
      return VideoReadStatus.Ok;
    }
  );
  mockVideo.vvid_read_audio.mockImplementation(
    (opts: { out_pts_ms: Float64Array; out_bytes: Int32Array }) => {
      opts.out_pts_ms[0] = 20;
      opts.out_bytes[0] = 3840;
      return VideoReadStatus.Ok;
    }
  );
  mockVideo.vvid_seek.mockImplementation(() => VideoReadStatus.Ok);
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

    mockVideo.vvid_duration_ms.mockImplementation(() => -1);
    mockVideo.vvid_has_audio.mockImplementation(() => 0);
    const live = backend.open("live.webm");
    expect(live.durationMs).toBeNull();
    expect(live.hasAudio).toBe(false);
    expect(mockVideo.vvid_close).toHaveBeenCalledTimes(1);
  });

  test("open throws VideoError on null handle", () => {
    mockVideo.vvid_open.mockImplementation(() => null);
    mockVideo.vvid_last_error.mockImplementation(() => "invalid header");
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

    mockVideo.vvid_read_video.mockImplementation(() => VideoReadStatus.Error);
    mockVideo.vvid_last_error.mockImplementation(() => "dav1d error");
    expect(() => backend.readVideo(buf)).toThrow("dav1d error");

    mockVideo.vvid_read_audio.mockImplementation(() => VideoReadStatus.Error);
    mockVideo.vvid_last_error.mockImplementation(() => "opus error");
    expect(() => backend.readAudio(buf)).toThrow("opus error");
  });

  test("seek is noop before open, succeeds after open, and throws on error", () => {
    const backend = new WebMVideoBackend();
    backend.seek(100);
    expect(mockVideo.vvid_seek).not.toHaveBeenCalled();

    backend.open("demo.webm");
    backend.seek(250);
    expect(mockVideo.vvid_seek).toHaveBeenCalledWith({
      v: FAKE_HANDLE,
      pts_ms: 250,
    });

    mockVideo.vvid_seek.mockImplementation(() => VideoReadStatus.Error);
    mockVideo.vvid_last_error.mockImplementation(() => "seek failed");
    expect(() => backend.seek(500)).toThrow("seek failed");
  });

  test("close is idempotent", () => {
    const backend = new WebMVideoBackend();
    backend.close();
    expect(mockVideo.vvid_close).not.toHaveBeenCalled();

    backend.open("demo.webm");
    backend.close();
    backend.close();
    expect(mockVideo.vvid_close).toHaveBeenCalledTimes(1);
  });
});