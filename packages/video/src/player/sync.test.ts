import { beforeEach, describe, expect, mock, test } from "bun:test";
import {
  VideoErrorCode,
  VideoPixelFormat,
  VideoReadStatus,
  VideoState,
} from "../enums.ts";
import { VideoError } from "../error.ts";
import type { VideoBackend, VideoInfo, VideoReadResult } from "../types.ts";
import { videoFrameByteSize } from "../utils.ts";

const audioInstance = {
  resume: mock(() => {}),
  pause: mock(() => {}),
  clear: mock(() => {}),
  push: mock(() => {}),
  destroy: mock(() => {}),
};

const actualAudio = await import("@vulcania/audio");
mock.module("@vulcania/audio", () => ({
  ...actualAudio,
  AudioPlayer: class MockAudioPlayer {
    public resume = audioInstance.resume;
    public pause = audioInstance.pause;
    public clear = audioInstance.clear;
    public push = audioInstance.push;
    public destroy = audioInstance.destroy;
  },
}));

const { VideoPlayer } = await import("./sync.ts");

function createMockBackend(
  frames: number[],
  options: {
    hasAudio?: boolean;
    audioChunks?: { ptsMs: number; bytes: number }[];
  } = {}
): {
  backend: VideoBackend;
  seeks: number[];
  closed: { count: number };
} {
  let index = 0;
  let audioIndex = 0;
  const seeks: number[] = [];
  const closed = { count: 0 };

  const info: VideoInfo = {
    width: 4,
    height: 4,
    pixelFormat: VideoPixelFormat.I420,
    durationMs: frames[frames.length - 1] ?? 0,
    hasAudio: options.hasAudio ?? false,
    audioSampleRate: options.hasAudio ? 48000 : 0,
    audioChannels: options.hasAudio ? 2 : 0,
  };

  const backend: VideoBackend = {
    name: "mock",
    open: () => {
      index = 0;
      audioIndex = 0;
      return info;
    },
    readVideo: (dst: Uint8Array): VideoReadResult => {
      const pts = frames[index];
      if (pts === undefined) {
        return { status: VideoReadStatus.Eof, ptsMs: 0, bytes: 0 };
      }
      dst.fill(index + 1);
      index += 1;
      return {
        status: VideoReadStatus.Ok,
        ptsMs: pts,
        bytes: videoFrameByteSize(4, 4, VideoPixelFormat.I420),
      };
    },
    readAudio: (dstPcm: Uint8Array): VideoReadResult => {
      const chunk = options.audioChunks?.[audioIndex];
      if (!chunk) {
        return { status: VideoReadStatus.Eof, ptsMs: 0, bytes: 0 };
      }
      dstPcm.fill(1, 0, chunk.bytes);
      audioIndex += 1;
      return {
        status: VideoReadStatus.Ok,
        ptsMs: chunk.ptsMs,
        bytes: chunk.bytes,
      };
    },
    seek: (ptsMs: number) => {
      seeks.push(ptsMs);
      const found = frames.findIndex((p) => p >= ptsMs);
      index = found >= 0 ? found : frames.length;
      audioIndex = 0;
    },
    close: () => {
      closed.count += 1;
    },
  };

  return { backend, seeks, closed };
}

beforeEach(() => {
  audioInstance.resume.mockClear();
  audioInstance.pause.mockClear();
  audioInstance.clear.mockClear();
  audioInstance.push.mockClear();
  audioInstance.destroy.mockClear();
});

describe("VideoPlayer", () => {
  test("open decodes poster frame and enters paused state", () => {
    const { backend } = createMockBackend([0, 33, 66, 100]);
    const player = new VideoPlayer({ backend, audio: false });

    expect(player.backendName).toBe("mock");
    const info = player.open("test.webm");
    expect(info.width).toBe(4);
    expect(player.state).toBe(VideoState.Paused);
    expect(player.currentPtsMs).toBe(0);
  });

  test("open records backend errors via recordOpenError", () => {
    const { backend } = createMockBackend([0]);
    const err = new VideoError(VideoErrorCode.MissingDecoder, "missing");
    backend.open = () => {
      throw err;
    };

    const player = new VideoPlayer({ backend, audio: false });
    expect(() => player.open("test.webm")).toThrow(err);
    expect(player.state).toBe(VideoState.Error);
  });

  test("tick advances frames, waits for future frame, and ends at EOF", () => {
    const { backend } = createMockBackend([0, 33, 66, 100]);
    const player = new VideoPlayer({ backend, audio: false });

    player.open("test.webm");
    expect(player.tick(0)).toBe(false);

    player.play(1000);
    expect(player.tick(1040)).toBe(true);
    expect(player.currentPtsMs).toBe(66);

    expect(player.tick(1050)).toBe(false);
    expect(player.tick(1200)).toBe(true);
    expect(player.state).toBe(VideoState.Ended);
  });

  test("loop seeks back to start on EOF", () => {
    const { backend, seeks } = createMockBackend([0, 33, 66]);
    const player = new VideoPlayer({ backend, audio: false, loop: true });

    player.open("test.webm");
    player.play(1000);
    player.tick(1500);
    expect(seeks).toContain(0);
    expect(player.state).toBe(VideoState.Playing);
  });

  test("seek clamps to duration and decodes frame at target", () => {
    const { backend, seeks } = createMockBackend([0, 33, 66, 100]);
    const player = new VideoPlayer({ backend, audio: false });

    player.seek(50, 1000);
    expect(seeks).toEqual([]);

    player.open("test.webm");
    player.seek(500, 2000);
    expect(seeks).toContain(100);
    expect(player.currentPtsMs).toBe(100);
  });

  test("pumpAudio pushes chunks up to prebuffer window and stops at EOF", () => {
    const { backend } = createMockBackend([0, 33, 66], {
      hasAudio: true,
      audioChunks: [
        { ptsMs: 20, bytes: 16 },
        { ptsMs: 400, bytes: 16 },
      ],
    });
    const player = new VideoPlayer({ backend, audio: true });

    player.open("test.webm");
    player.play(1000);
    player.tick(1010);
    expect(audioInstance.push).toHaveBeenCalledTimes(2);

    player.tick(1020);
    expect(audioInstance.push).toHaveBeenCalledTimes(2);
  });

  test("close releases backend", () => {
    const { backend, closed } = createMockBackend([0, 33]);
    const player = new VideoPlayer({ backend, audio: false });

    player.open("test.webm");
    player.close();
    expect(closed.count).toBeGreaterThanOrEqual(1);
    expect(player.state).toBe(VideoState.Idle);
  });
});
