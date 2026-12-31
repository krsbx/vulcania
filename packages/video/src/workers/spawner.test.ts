import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import * as realWorkerThreads from "node:worker_threads";
import {
  VideoErrorCode,
  VideoPixelFormat,
  VideoReadStatus,
} from "../enums.ts";
import { VideoError } from "../error.ts";
import type { VideoInfo } from "../types.ts";
import { WORKER_STATE } from "./constants.ts";
import { VideoWorkerOp } from "./enums.ts";
import type {
  VideoFramePayload,
  WorkerRequest,
  WorkerResponse,
} from "./types.ts";

type Listener = (...args: unknown[]) => void;

class FakeWorker {
  public readonly listeners = new Map<string, Listener[]>();
  public readonly sent: WorkerRequest[] = [];
  public unrefCalled = false;

  public constructor(_url: URL) {}

  public unref(): void {
    this.unrefCalled = true;
  }

  public on(event: string, listener: Listener): this {
    const list = this.listeners.get(event) ?? [];
    list.push(listener);
    this.listeners.set(event, list);
    return this;
  }

  public postMessage(msg: WorkerRequest): void {
    this.sent.push(msg);
  }

  public emit(event: string, ...args: unknown[]): void {
    for (const listener of this.listeners.get(event) ?? []) {
      listener(...args);
    }
  }

  public terminate(): Promise<number> {
    return Promise.resolve(0);
  }
}

const OriginalWorker = realWorkerThreads.Worker;

mock.module("node:worker_threads", () => ({
  ...realWorkerThreads,
  Worker: FakeWorker,
}));

const { runInVideoWorker } = (await import(
  `${import.meta.dir}/spawner.ts?mocked=${Date.now()}`
)) as typeof import("./spawner.ts");
const { runInVideoWorker: runInVideoWorkerTs } = await import("./spawner.ts");

function currentWorker(): FakeWorker {
  return WORKER_STATE.worker as unknown as FakeWorker;
}

afterEach(() => {
  WORKER_STATE.worker = null;
  WORKER_STATE.pending.clear();
});

afterAll(() => {
  WORKER_STATE.worker = null;
  WORKER_STATE.pending.clear();
  mock.module("node:worker_threads", () => ({
    ...realWorkerThreads,
    Worker: OriginalWorker,
  }));
});

describe("runInVideoWorker", () => {
  test("spawns worker, reuses it, and resolves all VideoWorkerOp responses", async () => {
    const info: VideoInfo = {
      width: 640,
      height: 360,
      pixelFormat: VideoPixelFormat.I420,
      durationMs: 5000,
      hasAudio: true,
      audioSampleRate: 48000,
      audioChannels: 2,
    };
    const pOpen = runInVideoWorker<VideoInfo>((id) => ({
      id,
      type: VideoWorkerOp.Open,
      path: "/tmp/demo.webm",
    }));
    const w = currentWorker();
    expect(w).not.toBeNull();
    expect(w.unrefCalled).toBe(true);

    // Unknown id is ignored safely
    w.emit("message", {
      id: 999999,
      ok: true,
      type: VideoWorkerOp.Close,
    } satisfies WorkerResponse);

    w.emit("message", {
      id: w.sent[0]!.id,
      ok: true,
      type: VideoWorkerOp.Open,
      info,
    } satisfies WorkerResponse);
    expect(await pOpen).toEqual(info);

    const buf = new ArrayBuffer(16);
    new Uint8Array(buf).fill(7);
    const pVideo = runInVideoWorker<VideoFramePayload>((id) => ({
      id,
      type: VideoWorkerOp.ReadVideo,
      capacity: 16,
    }));
    expect(currentWorker()).toBe(w);
    w.emit("message", {
      id: w.sent[1]!.id,
      ok: true,
      type: VideoWorkerOp.ReadVideo,
      status: VideoReadStatus.Ok,
      ptsMs: 33,
      bytes: 12,
      buffer: buf,
    } satisfies WorkerResponse);
    const frame = await pVideo;
    expect(frame.ptsMs).toBe(33);
    expect(frame.bytes).toBe(12);
    expect(frame.data.byteLength).toBe(12);

    const pcm = new ArrayBuffer(8);
    const pAudio = runInVideoWorker<VideoFramePayload>((id) => ({
      id,
      type: VideoWorkerOp.ReadAudio,
      capacity: 8,
    }));
    w.emit("message", {
      id: w.sent[2]!.id,
      ok: true,
      type: VideoWorkerOp.ReadAudio,
      status: VideoReadStatus.Ok,
      ptsMs: 20,
      bytes: 4,
      buffer: pcm,
    } satisfies WorkerResponse);
    const chunk = await pAudio;
    expect(chunk.ptsMs).toBe(20);
    expect(chunk.data.byteLength).toBe(4);

    const pSeek = runInVideoWorker<void>((id) => ({
      id,
      type: VideoWorkerOp.Seek,
      ptsMs: 1000,
    }));
    w.emit("message", {
      id: w.sent[3]!.id,
      ok: true,
      type: VideoWorkerOp.Seek,
    } satisfies WorkerResponse);
    expect(await pSeek).toBeUndefined();

    const pClose = runInVideoWorker<void>((id) => ({
      id,
      type: VideoWorkerOp.Close,
    }));
    w.emit("message", {
      id: w.sent[4]!.id,
      ok: true,
      type: VideoWorkerOp.Close,
    } satisfies WorkerResponse);
    expect(await pClose).toBeUndefined();
  });

  test("rejects pending job with VideoError on error response", async () => {
    const p = runInVideoWorker<VideoInfo>((id) => ({
      id,
      type: VideoWorkerOp.Open,
      path: "/tmp/bad.webm",
    }));
    const w = currentWorker();
    w.emit("message", {
      id: w.sent[0]!.id,
      ok: false,
      code: VideoErrorCode.OpenFailed,
      error: "invalid header",
    } satisfies WorkerResponse);

    try {
      await p;
      expect.unreachable("expected rejection");
    } catch (err) {
      expect(err).toBeInstanceOf(VideoError);
      expect((err as VideoError).code).toBe(VideoErrorCode.OpenFailed);
      expect((err as VideoError).message).toBe("invalid header");
    }
  });

  test("rejects all pending jobs and clears worker on error event", async () => {
    const p = runInVideoWorker<void>((id) => ({
      id,
      type: VideoWorkerOp.Close,
    }));
    const w = currentWorker();
    w.emit("error", new Error("video worker died"));
    await expect(p).rejects.toThrow("video worker died");
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);
  });

  test("handles exit event with and without pending jobs", async () => {
    const p = runInVideoWorker<void>((id) => ({
      id,
      type: VideoWorkerOp.Close,
    }));
    const w = currentWorker();
    w.emit("exit", 2);
    await expect(p).rejects.toThrow("Video worker exited with code 2");
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);

    WORKER_STATE.worker = w as unknown as realWorkerThreads.Worker;
    w.emit("exit", 0);
    expect(WORKER_STATE.worker).toBeNull();
  });

  test("resolves workers.ts when loaded from a .ts module URL", async () => {
    const p = runInVideoWorkerTs<void>((id) => ({
      id,
      type: VideoWorkerOp.Close,
    }));
    const w = currentWorker();
    w.emit("message", {
      id: w.sent[0]!.id,
      ok: true,
      type: VideoWorkerOp.Close,
    } satisfies WorkerResponse);
    await p;
  });
});