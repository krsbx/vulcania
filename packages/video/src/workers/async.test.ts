import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { VideoPixelFormat, VideoReadStatus } from "../enums.ts";
import {
  closeVideoAsync,
  openVideoAsync,
  readAudioChunkAsync,
  readVideoFrameAsync,
  seekVideoAsync,
  terminateVideoWorker,
} from "./async.ts";
import { WORKER_STATE } from "./constants.ts";
import { VideoWorkerOp } from "./enums.ts";
import * as spawner from "./spawner.ts";

let runSpy: ReturnType<typeof spyOn<typeof spawner, "runInVideoWorker">> | null =
  null;

afterEach(() => {
  runSpy?.mockRestore();
  runSpy = null;
  WORKER_STATE.worker = null;
  WORKER_STATE.pending.clear();
});

describe("workers/async", () => {
  test("dispatches open, readVideo, readAudio, seek, and close requests", async () => {
    const info = {
      width: 4,
      height: 4,
      pixelFormat: VideoPixelFormat.I420,
      durationMs: 1000,
      hasAudio: false,
      audioSampleRate: 0,
      audioChannels: 0,
    };
    runSpy = spyOn(spawner, "runInVideoWorker").mockImplementationOnce(
      async (build) => {
        expect(build(1)).toEqual({
          id: 1,
          type: VideoWorkerOp.Open,
          path: "demo.webm",
        });
        return info as never;
      }
    );
    expect(await openVideoAsync("demo.webm")).toBe(info);

    const payload = {
      status: VideoReadStatus.Ok,
      ptsMs: 33,
      bytes: 24,
      data: new Uint8Array(24),
    };
    runSpy.mockImplementationOnce(async (build) => {
      expect(build(2)).toEqual({
        id: 2,
        type: VideoWorkerOp.ReadVideo,
        capacity: 24,
      });
      return payload as never;
    });
    expect(await readVideoFrameAsync(24)).toBe(payload);

    runSpy.mockImplementationOnce(async (build) => {
      expect(build(3)).toEqual({
        id: 3,
        type: VideoWorkerOp.ReadAudio,
        capacity: 64,
      });
      return payload as never;
    });
    expect(await readAudioChunkAsync(64)).toBe(payload);

    runSpy.mockImplementationOnce(async (build) => {
      expect(build(4)).toEqual({
        id: 4,
        type: VideoWorkerOp.Seek,
        ptsMs: 500,
      });
      return undefined as never;
    });
    await seekVideoAsync(500);

    runSpy.mockImplementationOnce(async (build) => {
      expect(build(5)).toEqual({
        id: 5,
        type: VideoWorkerOp.Close,
      });
      return undefined as never;
    });
    await closeVideoAsync();
  });

  test("terminateVideoWorker is noop when idle and terminates active worker", async () => {
    await terminateVideoWorker();

    const terminate = mock(async () => 0);
    WORKER_STATE.worker = { terminate } as never;
    WORKER_STATE.pending.set(1, { resolve: () => {}, reject: () => {} });

    await terminateVideoWorker();
    expect(terminate).toHaveBeenCalledTimes(1);
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);
  });
});