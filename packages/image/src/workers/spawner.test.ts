import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import * as realWorkerThreads from "node:worker_threads";
import { WORKER_STATE } from "./constants.ts";
import { ImageProbeFormat, ImageWorkerOp } from "./enums.ts";
import type { WorkerRequest, WorkerResponse } from "./types.ts";

type Listener = (...args: unknown[]) => void;

class FakeWorker {
  public readonly listeners = new Map<string, Listener[]>();
  public readonly sent: Array<{ msg: WorkerRequest; transfer?: ArrayBuffer[] }> =
    [];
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

  public postMessage(msg: WorkerRequest, transfer?: ArrayBuffer[]): void {
    this.sent.push({ msg, transfer });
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

const { runInImageWorker } = (await import(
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

describe("runInImageWorker", () => {
  test("spawns worker, reuses it, and resolves all ImageWorkerOp responses", async () => {
    const p1 = runInImageWorker<number>((id) => ({
      id,
      type: ImageWorkerOp.LoadFile,
      file: "/tmp/a.png",
    }));
    const w = currentWorker();
    expect(w).not.toBeNull();
    expect(w.unrefCalled).toBe(true);
    expect(w.sent[0]!.transfer).toBeUndefined();

    // Unknown id is ignored safely
    w.emit("message", {
      id: 999999,
      ok: true,
      type: ImageWorkerOp.SaveFile,
    } satisfies WorkerResponse);

    w.emit("message", {
      id: w.sent[0]!.msg.id,
      ok: true,
      type: ImageWorkerOp.LoadFile,
      surfacePtr: 11,
    } satisfies WorkerResponse);
    expect(await p1).toBe(11);

    const bytes = new Uint8Array([1, 2, 3]);
    const p2 = runInImageWorker<number>(
      (id) => ({
        id,
        type: ImageWorkerOp.LoadMemory,
        data: bytes,
        format: "PNG",
      }),
      [bytes.buffer]
    );
    expect(currentWorker()).toBe(w);
    expect(w.sent[1]!.transfer).toEqual([bytes.buffer]);
    w.emit("message", {
      id: w.sent[1]!.msg.id,
      ok: true,
      type: ImageWorkerOp.LoadMemory,
      surfacePtr: 22,
    } satisfies WorkerResponse);
    expect(await p2).toBe(22);

    const p3 = runInImageWorker<number>((id) => ({
      id,
      type: ImageWorkerOp.LoadSizedSvg,
      file: "/tmp/a.svg",
      width: 32,
      height: 32,
    }));
    w.emit("message", {
      id: w.sent[2]!.msg.id,
      ok: true,
      type: ImageWorkerOp.LoadSizedSvg,
      surfacePtr: 33,
    } satisfies WorkerResponse);
    expect(await p3).toBe(33);

    const p4 = runInImageWorker<void>((id) => ({
      id,
      type: ImageWorkerOp.SaveFile,
      surfacePtr: 33,
      file: "/tmp/out.png",
    }));
    w.emit("message", {
      id: w.sent[3]!.msg.id,
      ok: true,
      type: ImageWorkerOp.SaveFile,
    } satisfies WorkerResponse);
    expect(await p4).toBeUndefined();

    const p5 = runInImageWorker<number>((id) => ({
      id,
      type: ImageWorkerOp.LoadAnimation,
      file: "/tmp/a.gif",
    }));
    w.emit("message", {
      id: w.sent[4]!.msg.id,
      ok: true,
      type: ImageWorkerOp.LoadAnimation,
      animationPtr: 44,
    } satisfies WorkerResponse);
    expect(await p5).toBe(44);

    const p6 = runInImageWorker<ImageProbeFormat | null>((id) => ({
      id,
      type: ImageWorkerOp.ProbeFormat,
      file: "/tmp/a.png",
    }));
    w.emit("message", {
      id: w.sent[5]!.msg.id,
      ok: true,
      type: ImageWorkerOp.ProbeFormat,
      format: ImageProbeFormat.Png,
    } satisfies WorkerResponse);
    expect(await p6).toBe(ImageProbeFormat.Png);
  });

  test("rejects pending job on worker error response", async () => {
    const p = runInImageWorker<number>((id) => ({
      id,
      type: ImageWorkerOp.LoadFile,
      file: "/tmp/missing.png",
    }));
    const w = currentWorker();
    w.emit("message", {
      id: w.sent[0]!.msg.id,
      ok: false,
      error: "not found",
    } satisfies WorkerResponse);
    await expect(p).rejects.toThrow("not found");
  });

  test("rejects all pending jobs and clears worker on error event", async () => {
    const p = runInImageWorker<number>((id) => ({
      id,
      type: ImageWorkerOp.LoadFile,
      file: "/tmp/a.png",
    }));
    const w = currentWorker();
    w.emit("error", new Error("image worker died"));
    await expect(p).rejects.toThrow("image worker died");
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);
  });

  test("handles exit event with and without pending jobs", async () => {
    const p = runInImageWorker<number>((id) => ({
      id,
      type: ImageWorkerOp.LoadFile,
      file: "/tmp/a.png",
    }));
    const w = currentWorker();
    w.emit("exit", 2);
    await expect(p).rejects.toThrow("Image worker exited with code 2");
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.pending.size).toBe(0);

    WORKER_STATE.worker = w as unknown as realWorkerThreads.Worker;
    w.emit("exit", 0);
    expect(WORKER_STATE.worker).toBeNull();
  });
});
