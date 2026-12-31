import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import type { TextureHandle } from "@vulcania/gpu";
import {
  VideoErrorCode,
  VideoPixelFormat,
  VideoReadStatus,
  VideoState,
} from "../enums.ts";
import { VideoError } from "../error.ts";
import type { VideoBackend, VideoInfo, VideoReadResult } from "../types.ts";
import { videoFrameByteSize } from "../utils.ts";

const FAKE_TEXTURE = {} as TextureHandle;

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

const actualBindings = await import("@vulcania/bindings");
const mockDestroyTexture = mock(() => {});
mock.module("@vulcania/bindings", () => ({
  ...actualBindings,
  sdl: {
    ...actualBindings.sdl,
    SDL_DestroyTexture: mockDestroyTexture,
  },
}));

const actualUtils = await import("./utils.ts");
const createStreamingTextureSpy = mock(() => FAKE_TEXTURE);
const updateVideoTextureSpy = mock(() => {});
const { spyOn } = await import("bun:test");

let createTexSpy: ReturnType<
  typeof spyOn<typeof actualUtils, "createStreamingTexture">
>;
let updateTexSpy: ReturnType<
  typeof spyOn<typeof actualUtils, "updateVideoTexture">
>;

const { VideoPlayer } = await import("./index.ts");

function createMockBackend(
  frames: number[],
  options: {
    hasAudio?: boolean;
    durationMs?: number | null;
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
    durationMs:
      options.durationMs !== undefined
        ? options.durationMs
        : (frames[frames.length - 1] ?? 0),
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
  mockDestroyTexture.mockClear();
  createStreamingTextureSpy.mockClear();
  updateVideoTextureSpy.mockClear();
  createTexSpy = spyOn(
    actualUtils,
    "createStreamingTexture"
  ).mockImplementation(createStreamingTextureSpy);
  updateTexSpy = spyOn(actualUtils, "updateVideoTexture").mockImplementation(
    updateVideoTextureSpy
  );
});

afterEach(() => {
  createTexSpy.mockRestore();
  updateTexSpy.mockRestore();
});

describe("VideoPlayer", () => {
  test("open decodes poster frame and enters paused state", () => {
    const { backend } = createMockBackend([0, 33, 66, 100]);
    const player = new VideoPlayer({ backend, audio: false });

    const info = player.open("test.webm");
    expect(info.width).toBe(4);
    expect(player.state).toBe(VideoState.Paused);
    expect(player.currentPtsMs).toBe(0);
    expect(player.texture).toBeNull();
  });

  test("play/tick advances frames, waits for future frame, ends at EOF, and replays from Ended", () => {
    const { backend, seeks } = createMockBackend([0, 33, 66, 100]);
    const player = new VideoPlayer({ backend, audio: false });

    player.open("test.webm");
    player.play(1000);
    expect(player.state).toBe(VideoState.Playing);

    expect(player.tick(1040)).toBe(true);
    expect(player.currentPtsMs).toBe(66);

    // Next pending frame (66) is still ahead of targetPtsMs (50)
    expect(player.tick(1050)).toBe(false);
    expect(player.currentPtsMs).toBe(66);

    expect(player.tick(1200)).toBe(true);
    expect(player.state).toBe(VideoState.Ended);

    // Replay from Ended seeks back to 0
    player.play(1300);
    expect(seeks).toContain(0);
    expect(player.state).toBe(VideoState.Playing);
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

  test("close releases backend, audio player, and texture respecting destroySdl", () => {
    const { backend, closed } = createMockBackend([0, 33], { hasAudio: true });
    const player = new VideoPlayer({ backend, audio: true });

    player.open("test.webm");
    player.syncTexture({});
    player.close({ destroySdl: false });
    expect(audioInstance.destroy).not.toHaveBeenCalled();
    expect(mockDestroyTexture).not.toHaveBeenCalled();

    player.open("test.webm");
    player.syncTexture({});
    player.close();
    expect(closed.count).toBeGreaterThanOrEqual(2);
    expect(audioInstance.destroy).toHaveBeenCalledTimes(1);
    expect(mockDestroyTexture).toHaveBeenCalledWith({ texture: FAKE_TEXTURE });
    expect(player.state).toBe(VideoState.Idle);
    expect(player.info).toBeNull();
  });

  test("open captures VideoError and wraps non-VideoError failures", () => {
    const { backend } = createMockBackend([0]);
    const videoErr = new VideoError(VideoErrorCode.MissingDecoder, "missing");
    backend.open = () => {
      throw videoErr;
    };

    const player = new VideoPlayer({ backend, audio: false });
    expect(player.backendName).toBe("mock");
    expect(() => player.open("test.webm")).toThrow(videoErr);
    expect(player.state).toBe(VideoState.Error);
    expect(player.error).toBe(videoErr);

    backend.open = () => {
      throw new Error("boom");
    };
    expect(() => player.open("test.webm")).toThrow(VideoError);
    expect(player.error?.code).toBe(VideoErrorCode.OpenFailed);
    expect(player.error?.message).toBe("boom");
  });

  test("pause and seek update playback state and clamp timestamp including live streams", () => {
    const { backend, seeks } = createMockBackend([0, 33, 66, 100]);
    const player = new VideoPlayer({ backend, audio: false });

    player.open("test.webm");
    player.play(1000);
    player.pause();
    expect(player.state).toBe(VideoState.Paused);
    expect(player.tick(2000)).toBe(false);

    player.seek(500, 2000);
    expect(seeks).toContain(100);
    expect(player.currentPtsMs).toBe(100);

    const live = createMockBackend([0, 33], { durationMs: null });
    const livePlayer = new VideoPlayer({ backend: live.backend, audio: false });
    livePlayer.open("live.webm");
    livePlayer.seek(250, 1000);
    expect(live.seeks).toContain(250);
  });

  test("syncTexture creates and updates once, then returns cached texture when clean", () => {
    const { backend } = createMockBackend([0, 33]);
    const player = new VideoPlayer({ backend, audio: false });

    expect(player.syncTexture({})).toBeNull();

    player.open("test.webm");
    const first = player.syncTexture({});
    expect(first).toBe(FAKE_TEXTURE);
    expect(createStreamingTextureSpy).toHaveBeenCalledTimes(1);
    expect(updateVideoTextureSpy).toHaveBeenCalledTimes(1);

    const second = player.syncTexture({});
    expect(second).toBe(FAKE_TEXTURE);
    expect(createStreamingTextureSpy).toHaveBeenCalledTimes(1);
    expect(updateVideoTextureSpy).toHaveBeenCalledTimes(1);
  });

  test("pumpAudio pushes chunks up to prebuffer window and marks EOF", () => {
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

    // Next tick hits audio EOF
    player.tick(1020);
    expect(audioInstance.push).toHaveBeenCalledTimes(2);
  });
});