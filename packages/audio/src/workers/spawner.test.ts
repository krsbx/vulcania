import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import * as realWorkerThreads from "node:worker_threads";
import { WORKER_STATE } from "./constants.ts";
import { AudioWorkerOp } from "./enums.ts";
import type { WorkerRequest, WorkerResponse } from "./types.ts";

type Listener = (...args: unknown[]) => void;

class FakeWorker {
  public readonly listeners = new Map<string, Listener[]>();
  public readonly sent: Array<{ msg: WorkerRequest; transfer?: ArrayBuffer[] }> =
    [];
  public unrefCalled = false;
  public terminateCalled = false;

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

  public postMessage(msg: WorkerRequest, transfer?: ArrayBuffer[]): void {
    this.sent.push({ msg, transfer });
  }

  public emit(event: string, ...args: unknown[]): void {
    for (const listener of this.listeners.get(event) ?? []) {
      listener(...args);
    }
  }

  public terminate(): Promise<number> {
    this.terminateCalled = true;
    return Promise.resolve(0);
  }
}

const OriginalWorker = realWorkerThreads.Worker;

mock.module("node:worker_threads", () => ({
  ...realWorkerThreads,
  Worker: FakeWorker,
}));

const { runInAudioWorker } = (await import(
  `${import.meta.dir}/spawner.ts?mocked=${Date.now()}`
)) as typeof import("./spawner.ts");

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

describe("runInAudioWorker", () => {
  test("spawns worker, sends with and without transferList, and resolves all ops", async () => {
    const buf = new Uint8Array([1, 2, 3]);
    const p1 = runInAudioWorker<{ ok: boolean }>(
      (id) => ({ id, type: AudioWorkerOp.ParseWav, data: buf }),
      [buf.buffer]
    );

    const w = currentWorker();
    expect(w).not.toBeNull();
    expect(w.unrefCalled).toBe(true);
    expect(w.sent[0]!.transfer).toEqual([buf.buffer]);

    const id1 = w.sent[0]!.msg.id;
    // Unknown id is ignored safely
    w.emit("message", {
      id: 999999,
      ok: true,
      type: AudioWorkerOp.GenerateTone,
      pcm: new Uint8Array(0),
    } satisfies WorkerResponse);

    w.emit("message", {
      id: id1,
      ok: true,
      type: AudioWorkerOp.ParseWav,
      wav: { ok: true },
    } as unknown as WorkerResponse);
    expect(await p1).toEqual({ ok: true });

    // Second call reuses existing worker and omits transferList
    const p2 = runInAudioWorker<Uint8Array>((id) => ({
      id,
      type: AudioWorkerOp.GenerateTone,
      options: { frequency: 440, durationMs: 10 },
    }));
    expect(currentWorker()).toBe(w);
    expect(w.sent[1]!.transfer).toBeUndefined();
    const id2 = w.sent[1]!.msg.id;
    const pcm = new Uint8Array([9, 8]);
    w.emit("message", {
      id: id2,
      ok: true,
      type: AudioWorkerOp.GenerateTone,
      pcm,
    } satisfies WorkerResponse);
    expect(await p2).toBe(pcm);

    // LoadMixAudio resolves audioPtr
    const p3 = runInAudioWorker<number>((id) => ({
      id,
      type: AudioWorkerOp.LoadMixAudio,
      mixerPtr: 10,
      path: "/tmp/a.wav",
      predecode: true,
    }));
    const id3 = w.sent[2]!.msg.id;
    w.emit("message", {
      id: id3,
      ok: true,
      type: AudioWorkerOp.LoadMixAudio,
      audioPtr: 42,
    } satisfies WorkerResponse);
    expect(await p3).toBe(42);
  });

  test("rejects pending job on worker error response", async () => {
    const p = runInAudioWorker<number>((id) => ({
      id,
      type: AudioWorkerOp.LoadMixAudio,
      mixerPtr: null,
      path: "/tmp/missing.wav",
      predecode: false,
    }));
    const w = currentWorker();
    const id = w.sent[0]!.msg.id;
    w.emit("message", {
      id,
      ok: false,
      error: "boom",
    } satisfies WorkerResponse);

    await expect(p).rejects.toThrow("boom");
  });

  test("rejects all pending jobs and resets worker on error event", async () => {
    const p = runInAudioWorker<number>((id) => ({
      id,
      type: AudioWorkerOp.LoadMixAudio,
      mixerPtr: null,
      path: "/tmp/x.wav",
      predecode: true,
    }));
    const w = currentWorker();
    w.emit("error", new Error("worker crashed"));

    await expect(p).rejects.toThrow("worker crashed");
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);
  });

  test("handles exit event with and without pending jobs", async () => {
    const p = runInAudioWorker<number>((id) => ({
      id,
      type: AudioWorkerOp.LoadMixAudio,
      mixerPtr: null,
      path: "/tmp/x.wav",
      predecode: true,
    }));
    const w = currentWorker();
    w.emit("exit", 1);

    await expect(p).rejects.toThrow("Audio worker exited with code 1");
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);

    // Exit with no pending jobs resets worker cleanly
    WORKER_STATE.worker = w as unknown as realWorkerThreads.Worker;
    w.emit("exit", 0);
    expect(WORKER_STATE.worker).toBeNull();
  });
});
