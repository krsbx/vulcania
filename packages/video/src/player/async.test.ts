import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import {
  VideoErrorCode,
  VideoPixelFormat,
  VideoReadStatus,
  VideoState,
} from "../enums.ts";
import { VideoError } from "../error.ts";
import type { VideoInfo } from "../types.ts";
import * as actualWorkers from "../workers/index.ts";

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

const { AsyncVideoPlayer } = await import("./async.ts");

const baseInfo: VideoInfo = {
  width: 4,
  height: 4,
  pixelFormat: VideoPixelFormat.I420,
  durationMs: 1000,
  hasAudio: true,
  audioSampleRate: 48000,
  audioChannels: 2,
};

let spies: Array<{ mockRestore(): void }> = [];

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

function mockWorkerStream(
  vFrames = [
    { status: VideoReadStatus.Ok, ptsMs: 0, bytes: 24, data: new Uint8Array(24) },
    { status: VideoReadStatus.Ok, ptsMs: 33, bytes: 24, data: new Uint8Array(24) },
    { status: VideoReadStatus.Ok, ptsMs: 66, bytes: 24, data: new Uint8Array(24) },
    { status: VideoReadStatus.Eof, ptsMs: 0, bytes: 0, data: new Uint8Array(0) },
  ],
  aChunks = [
    { status: VideoReadStatus.Ok, ptsMs: 10, bytes: 8, data: new Uint8Array(8) },
    { status: VideoReadStatus.Ok, ptsMs: 500, bytes: 8, data: new Uint8Array(8) },
    { status: VideoReadStatus.Eof, ptsMs: 0, bytes: 0, data: new Uint8Array(0) },
  ]
): {
  seekSpy: ReturnType<typeof spyOn<typeof actualWorkers, "seekVideoAsync">>;
  closeSpy: ReturnType<typeof spyOn<typeof actualWorkers, "closeVideoAsync">>;
} {
  let vi = 0;
  let ai = 0;
  const seekSpy = spyOn(actualWorkers, "seekVideoAsync").mockResolvedValue(
    undefined
  );
  const closeSpy = spyOn(actualWorkers, "closeVideoAsync").mockResolvedValue(
    undefined
  );
  spies.push(
    seekSpy,
    closeSpy,
    spyOn(actualWorkers, "openVideoAsync").mockResolvedValue(baseInfo),
    spyOn(actualWorkers, "readVideoFrameAsync").mockImplementation(
      async () => vFrames[vi++] ?? vFrames[vFrames.length - 1]!
    ),
    spyOn(actualWorkers, "readAudioChunkAsync").mockImplementation(
      async () => aChunks[ai++] ?? aChunks[aChunks.length - 1]!
    )
  );
  return { seekSpy, closeSpy };
}

beforeEach(() => {
  audioInstance.resume.mockClear();
  audioInstance.pause.mockClear();
  audioInstance.clear.mockClear();
  audioInstance.push.mockClear();
  audioInstance.destroy.mockClear();
  spies = [];
});

afterEach(() => {
  for (const s of spies) s.mockRestore();
  spies = [];
});

describe("AsyncVideoPlayer", () => {
  test("open decodes poster frame in worker and enters paused state", async () => {
    const { closeSpy } = mockWorkerStream();
    const player = new AsyncVideoPlayer({ audio: true });

    expect(player.backendName).toBe("webm-av1-opus-worker");
    const info = await player.open("demo.webm");
    expect(info).toEqual(baseInfo);
    expect(player.state).toBe(VideoState.Paused);
    expect(player.currentPtsMs).toBe(0);

    player.close();
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  test("open records worker errors via recordOpenError", async () => {
    spies.push(
      spyOn(actualWorkers, "openVideoAsync").mockRejectedValue(
        new Error("boom")
      )
    );
    const player = new AsyncVideoPlayer({ audio: false });

    await expect(player.open("bad.webm")).rejects.toBeInstanceOf(VideoError);
    expect(player.error?.code).toBe(VideoErrorCode.OpenFailed);
  });

  test("tick consumes prefetched video/audio and ends at EOF", async () => {
    const { seekSpy } = mockWorkerStream();
    const player = new AsyncVideoPlayer({ audio: true });

    expect(player.tick(0)).toBe(false);
    await player.open("demo.webm");
    await flushMicrotasks();

    player.play(1000);
    expect(player.tick(1040)).toBe(true);
    expect(player.currentPtsMs).toBe(33);
    expect(audioInstance.push).toHaveBeenCalledTimes(1);

    expect(player.tick(1080)).toBe(true);
    expect(player.state).toBe(VideoState.Ended);

    player.seek(200, 1100);
    await flushMicrotasks();
    expect(seekSpy).toHaveBeenCalledWith(200);
    player.close();
  });

  test("loop seeks back to 0 on EOF", async () => {
    const seekSpy = spyOn(actualWorkers, "seekVideoAsync").mockResolvedValue(
      undefined
    );
    spies.push(
      seekSpy,
      spyOn(actualWorkers, "openVideoAsync").mockResolvedValue({
        ...baseInfo,
        hasAudio: false,
      }),
      spyOn(actualWorkers, "readVideoFrameAsync").mockResolvedValue({
        status: VideoReadStatus.Eof,
        ptsMs: 0,
        bytes: 0,
        data: new Uint8Array(0),
      }),
      spyOn(actualWorkers, "closeVideoAsync").mockResolvedValue(undefined)
    );

    const player = new AsyncVideoPlayer({ audio: false, loop: true });
    await player.open("live.webm");
    await flushMicrotasks();

    player.play(1000);
    expect(player.tick(1100)).toBe(true);
    expect(seekSpy).toHaveBeenCalledWith(0);
    player.close();
  });

  test("handles rejected video and audio prefetch requests cleanly", async () => {
    spies.push(
      spyOn(actualWorkers, "openVideoAsync").mockResolvedValue(baseInfo),
      spyOn(actualWorkers, "readVideoFrameAsync")
        .mockResolvedValueOnce({
          status: VideoReadStatus.Ok,
          ptsMs: 0,
          bytes: 24,
          data: new Uint8Array(24),
        })
        .mockRejectedValueOnce(new Error("video decode failed")),
      spyOn(actualWorkers, "readAudioChunkAsync").mockRejectedValueOnce(
        new Error("audio decode failed")
      ),
      spyOn(actualWorkers, "closeVideoAsync").mockResolvedValue(undefined)
    );

    const player = new AsyncVideoPlayer({ audio: true });
    await player.open("demo.webm");
    await flushMicrotasks();

    expect(player.state).toBe(VideoState.Paused);
    player.close();
  });
});