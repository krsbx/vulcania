import { EventEmitter } from "node:events";
import { afterAll, beforeAll, describe, expect, it, mock } from "bun:test";
import {
  InspectorRpcOp,
  MainMessageType,
  WorkerMessageType,
} from "./enums.ts";
import type { MainToWorkerMessage, WorkerToMainMessage } from "./types.ts";

class FakePort extends EventEmitter {
  public readonly sent: WorkerToMainMessage[] = [];
  private readonly messageListeners: Array<(msg: WorkerToMainMessage) => void> = [];

  public postMessage(msg: WorkerToMainMessage): void {
    this.sent.push(msg);
    for (const fn of this.messageListeners) fn(msg);
  }

  public waitFor(
    predicate: (msg: WorkerToMainMessage) => boolean
  ): Promise<WorkerToMainMessage> {
    const existing = this.sent.find(predicate);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve) => {
      const handler = (msg: WorkerToMainMessage): void => {
        if (predicate(msg)) {
          const idx = this.messageListeners.indexOf(handler);
          if (idx >= 0) this.messageListeners.splice(idx, 1);
          resolve(msg);
        }
      };
      this.messageListeners.push(handler);
    });
  }

  public emitFromMain(msg: MainToWorkerMessage): void {
    this.emit("message", msg);
  }
}

const port = new FakePort();
let baseUrl = "";
let pendingSseReader: { read(): Promise<{ done: boolean }> } | undefined;

beforeAll(async () => {
  await mock.module("node:worker_threads", () => ({
    parentPort: port,
    workerData: { host: "127.0.0.1", port: 0 },
  }));

  await import("./workers.ts");

  const listening = await port.waitFor(
    (msg) => msg.type === WorkerMessageType.Listening
  );
  if (listening.type !== WorkerMessageType.Listening) {
    throw new Error("Expected Listening message");
  }
  baseUrl = `http://127.0.0.1:${listening.port}`;
});

afterAll(async () => {
  port.emitFromMain({ type: MainMessageType.Close });
  await port.waitFor((msg) => msg.type === WorkerMessageType.Closed);
  if (pendingSseReader) {
    const end = await pendingSseReader.read();
    expect(end.done).toBe(true);
    pendingSseReader = undefined;
  }
  mock.restore();
});

describe("inspector worker", () => {
  it("serves GET / with inspect.html", async () => {
    const res = await fetch(`${baseUrl}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    const html = await res.text();
    expect(html.length).toBeGreaterThan(0);
  });

  it("handles broadcast with no connected clients", () => {
    expect(() =>
      port.emitFromMain({
        type: MainMessageType.Broadcast,
        event: "empty",
        payload: { ok: true },
      })
    ).not.toThrow();
  });

  it("streams SSE events and reports client connect/disconnect", async () => {
    const controller = new AbortController();
    const res = await fetch(`${baseUrl}/events`, { signal: controller.signal });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/event-stream");

    const connected = await port.waitFor(
      (msg) => msg.type === WorkerMessageType.Clients && msg.count === 1
    );
    expect(connected).toEqual({
      type: WorkerMessageType.Clients,
      count: 1,
    });

    const reader = res.body?.getReader();
    expect(reader).toBeDefined();
    const decoder = new TextDecoder();

    const first = await reader!.read();
    expect(decoder.decode(first.value)).toContain("retry: 1000\n\n");

    port.emitFromMain({
      type: MainMessageType.Broadcast,
      event: "snapshot",
      payload: { version: 3 },
    });

    const second = await reader!.read();
    expect(decoder.decode(second.value)).toBe(
      `event: snapshot\ndata: {"version":3}\n\n`
    );

    controller.abort();
    const disconnected = await port.waitFor(
      (msg) => msg.type === WorkerMessageType.Clients && msg.count === 0
    );
    expect(disconnected).toEqual({
      type: WorkerMessageType.Clients,
      count: 0,
    });
  });

  it("handles POST /select RPC", async () => {
    const rpcPromise = port.waitFor(
      (msg) =>
        msg.type === WorkerMessageType.Rpc && msg.op === InspectorRpcOp.Select
    );
    const fetchPromise = fetch(`${baseUrl}/select`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ windowId: 1, stableId: 42 }),
    });

    const rpc = await rpcPromise;
    expect(rpc).toMatchObject({
      type: WorkerMessageType.Rpc,
      op: InspectorRpcOp.Select,
      windowId: 1,
      stableId: 42,
    });
    if (rpc.type !== WorkerMessageType.Rpc) {
      throw new Error("Expected Rpc message");
    }

    port.emitFromMain({
      type: MainMessageType.RpcResult,
      id: rpc.id,
      status: 200,
      body: { selected: 42 },
    });

    const res = await fetchPromise;
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ selected: 42 });
  });

  it("handles POST /clear RPC", async () => {
    const rpcPromise = port.waitFor(
      (msg) =>
        msg.type === WorkerMessageType.Rpc && msg.op === InspectorRpcOp.Clear
    );
    const fetchPromise = fetch(`${baseUrl}/clear`, { method: "POST" });

    const rpc = await rpcPromise;
    if (rpc.type !== WorkerMessageType.Rpc) {
      throw new Error("Expected Rpc message");
    }

    port.emitFromMain({
      type: MainMessageType.RpcResult,
      id: rpc.id,
      status: 200,
      body: { cleared: true },
    });

    const res = await fetchPromise;
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ cleared: true });
  });

  it("handles GET /api/node RPC", async () => {
    const rpcPromise = port.waitFor(
      (msg) =>
        msg.type === WorkerMessageType.Rpc &&
        msg.op === InspectorRpcOp.NodeDetail
    );
    const fetchPromise = fetch(`${baseUrl}/api/node?windowId=2&stableId=9`);

    const rpc = await rpcPromise;
    expect(rpc).toMatchObject({
      type: WorkerMessageType.Rpc,
      op: InspectorRpcOp.NodeDetail,
      windowId: 2,
      stableId: 9,
    });
    if (rpc.type !== WorkerMessageType.Rpc) {
      throw new Error("Expected Rpc message");
    }

    port.emitFromMain({
      type: MainMessageType.RpcResult,
      id: rpc.id,
      status: 200,
      body: { id: 9, tag: "Box" },
    });

    const res = await fetchPromise;
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 9, tag: "Box" });
  });

  it("ignores RpcResult for unknown id", () => {
    expect(() =>
      port.emitFromMain({
        type: MainMessageType.RpcResult,
        id: 9999,
        status: 200,
        body: {},
      })
    ).not.toThrow();
  });

  it("returns 404 for unknown routes", async () => {
    const res = await fetch(`${baseUrl}/does-not-exist`);
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toBe("text/plain");
    expect(await res.text()).toBe("not found");
  });

  it("returns 500 JSON when POST /select body is invalid JSON", async () => {
    const res = await fetch(`${baseUrl}/select`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bad json",
    });
    expect(res.status).toBe(500);
    expect(res.headers.get("content-type")).toBe("application/json");
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain("SyntaxError");
  });

  it("keeps SSE client open until Close message ends it", async () => {
    const res = await fetch(`${baseUrl}/events`);
    expect(res.status).toBe(200);
    const reader = res.body?.getReader();
    expect(reader).toBeDefined();
    await reader!.read();
    pendingSseReader = reader;
  });
});
