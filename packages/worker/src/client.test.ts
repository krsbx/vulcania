import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Worker } from "node:worker_threads";
import { pathToFileURL } from "node:url";
import { createWorkerClient } from "./client.ts";
import type { PendingWorkerJob, WorkerClientState } from "./types.ts";

interface TestRequest {
  id: number;
  value: number;
}

type TestResponse =
  | { id: number; ok: true; result: number }
  | { id: number; ok: false; error: string; code?: number };

type Listener = (...args: unknown[]) => void;

class FakeWorker {
  public unreffed = false;
  public terminated = false;
  public posted: Array<{ msg: unknown; transfer?: ArrayBuffer[] }> = [];
  private listeners = new Map<string, Listener[]>();

  public unref(): void {
    this.unreffed = true;
  }

  public on(event: string, listener: Listener): this {
    const list = this.listeners.get(event) ?? [];
    list.push(listener);
    this.listeners.set(event, list);
    return this;
  }

  public postMessage(msg: unknown, transfer?: ArrayBuffer[]): void {
    this.posted.push({ msg, transfer });
  }

  public async terminate(): Promise<number> {
    this.terminated = true;
    return 0;
  }

  public emit(event: string, ...args: unknown[]): void {
    for (const listener of this.listeners.get(event) ?? []) {
      listener(...args);
    }
  }
}

function makeHarness(overrides?: {
  mapError?: (res: Extract<TestResponse, { ok: false }>) => Error;
}): {
  fake: FakeWorker;
  state: WorkerClientState;
  client: ReturnType<typeof createWorkerClient<TestRequest, TestResponse>>;
  createCalls: () => number;
} {
  const fake = new FakeWorker();
  const state: WorkerClientState = {
    worker: null,
    nextJobId: 1,
    pending: new Map<number, PendingWorkerJob>(),
  };
  let calls = 0;

  const client = createWorkerClient<TestRequest, TestResponse>({
    name: "Test",
    url: new URL("file:///tmp/fake-worker.js"),
    mapResult: (res) => res.result,
    mapError: overrides?.mapError,
    state,
    createWorker: () => {
      calls++;
      return fake as unknown as Worker;
    },
  });

  return { fake, state, client, createCalls: () => calls };
}

describe("createWorkerClient", () => {
  test("spawns lazily once and unrefs worker", async () => {
    const { fake, client, createCalls } = makeHarness();

    expect(createCalls()).toBe(0);

    const p1 = client.run<number>((id) => ({ id, value: 1 }));
    const p2 = client.run<number>((id) => ({ id, value: 2 }));

    expect(createCalls()).toBe(1);
    expect(fake.unreffed).toBe(true);
    expect(fake.posted).toHaveLength(2);

    fake.emit("message", { id: 1, ok: true, result: 10 });
    fake.emit("message", { id: 2, ok: true, result: 20 });

    expect(await p1).toBe(10);
    expect(await p2).toBe(20);
  });

  test("ignores unknown job ids", () => {
    const { fake, client } = makeHarness();
    void client.run<number>((id) => ({ id, value: 1 }));

    expect(() => {
      fake.emit("message", { id: 999, ok: true, result: 0 });
    }).not.toThrow();
  });

  test("rejects with default Error when ok is false", async () => {
    const { fake, client } = makeHarness();
    const p = client.run<number>((id) => ({ id, value: 1 }));

    fake.emit("message", { id: 1, ok: false, error: "boom" });

    await expect(p).rejects.toThrow("boom");
  });

  test("uses custom mapError when provided", async () => {
    const { fake, client } = makeHarness({
      mapError: (res) => new TypeError(`code=${res.code}:${res.error}`),
    });
    const p = client.run<number>((id) => ({ id, value: 1 }));

    fake.emit("message", { id: 1, ok: false, error: "bad", code: 42 });

    await expect(p).rejects.toThrow("code=42:bad");
  });

  test("forwards transferList when non-empty", async () => {
    const { fake, client } = makeHarness();
    const buf = new ArrayBuffer(8);

    const p = client.run<number>((id) => ({ id, value: 1 }), [buf]);
    expect(fake.posted[0]?.transfer).toEqual([buf]);

    fake.emit("message", { id: 1, ok: true, result: 7 });
    expect(await p).toBe(7);
  });

  test("rejects pending jobs and resets worker on error", async () => {
    const { fake, state, client } = makeHarness();
    const p = client.run<number>((id) => ({ id, value: 1 }));

    fake.emit("error", new Error("worker crashed"));

    await expect(p).rejects.toThrow("worker crashed");
    expect(state.pending.size).toBe(0);
    expect(state.worker).toBeNull();
  });

  test("rejects pending jobs with worker name and code on exit", async () => {
    const { fake, state, client } = makeHarness();
    const p = client.run<number>((id) => ({ id, value: 1 }));

    fake.emit("exit", 137);

    await expect(p).rejects.toThrow("Test worker exited with code 137");
    expect(state.pending.size).toBe(0);
    expect(state.worker).toBeNull();
  });

  test("terminate is no-op when not started and cleans up when running", async () => {
    const { fake, state, client } = makeHarness();

    await client.terminate();
    expect(fake.terminated).toBe(false);

    const pending = client.run<number>((id) => ({ id, value: 1 }));
    await client.terminate();

    await expect(pending).rejects.toThrow("Test worker terminated");
    expect(fake.terminated).toBe(true);
    expect(state.worker).toBeNull();
    expect(state.pending.size).toBe(0);
  });

  test("works with default state and real Worker factory", async () => {
    const dir = mkdtempSync(join(tmpdir(), "vulcania-worker-test-"));
    const workerFile = join(dir, "echo.js");
    writeFileSync(
      workerFile,
      [
        'import { parentPort } from "node:worker_threads";',
        'parentPort?.on("message", (msg) => {',
        "  parentPort?.postMessage({ id: msg.id, ok: true, result: msg.value * 2 });",
        "});",
      ].join("\n")
    );

    const client = createWorkerClient<TestRequest, TestResponse>({
      name: "Echo",
      url: pathToFileURL(workerFile),
      mapResult: (res) => res.result,
    });

    try {
      const value = await client.run<number>((id) => ({ id, value: 21 }));
      expect(value).toBe(42);
    } finally {
      await client.terminate();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
