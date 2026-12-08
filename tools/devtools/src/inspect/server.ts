/**
 * Devtools inspector server — runs node:http + SSE + JSON serialization on
 * a worker thread so the main UI loop only reads live App state when clients
 * are connected or an RPC arrives.
 *
 * Protocol:
 *   GET  /events                      SSE — `frame` stats (≤10 Hz) +
 *                                     `tree` snapshots (≤4 Hz)
 *   POST /select {windowId, stableId} arms the window's paintOverlay —
 *                                     a 2px accent outline on the node
 *   POST /clear                       disarms every overlay
 *   GET  /api/node?windowId&stableId  states + resolved style detail
 *   GET  /                            the single-file UI
 */
import type { LayoutNode } from "@vulcania/layout";
import { type Painter, parseColor } from "@vulcania/paint";
import { Worker } from "node:worker_threads";
import { nodeDetail } from "./detail.ts";
import { snapshotWindow } from "./snapshot.ts";
import type { InspectableApp, TreeSnapshot } from "./types.ts";
import {
  InspectorRpcOp,
  MainMessageType,
  type MainToWorkerMessage,
  type WorkerInitData,
  WorkerMessageType,
  type WorkerToMainMessage,
} from "./workers/index.ts";

const ACCENT = "#e94560";
const OUTLINE_PX = 2;
const FRAME_EVENT_MS = 100; // ≤10 Hz frame stats
const TREE_EVENT_MS = 250; // ≤4 Hz tree snapshots

export interface InspectOptions {
  /** @default 6060 */
  port?: number;
  /** @default 127.0.0.1 — loopback only; the inspector trusts the app. */
  host?: string;
  /** Test seam — tighten the sampler periods. @default 100 */
  frameIntervalMs?: number;
  /** Test seam. @default 250 */
  treeIntervalMs?: number;
}

export interface InspectHandle {
  /** The actually-bound port (an ephemeral port resolves here). */
  readonly port: number;
  /** Resolves with the bound port once the worker HTTP server is listening. */
  readonly ready: Promise<number>;
  /** Stop the samplers and close the server. */
  close(): Promise<void>;
}

export function inspect(
  app: InspectableApp,
  options: InspectOptions = {}
): InspectHandle {
  let selection: { windowId: number; stableId: number } | null = null;
  let boundPort = options.port ?? 6060;
  let clientCount = 0;
  let resolveClosed: (() => void) | null = null;
  let resolveReady: ((port: number) => void) | null = null;
  const ready = new Promise<number>((resolve) => {
    resolveReady = resolve;
  });

  const windowOf = (windowId: number): InspectableApp["all"][number] | null =>
    app.all.find((window) => window.id === windowId) ?? null;

  const workerData: WorkerInitData = {
    port: options.port ?? 6060,
    host: options.host ?? "127.0.0.1",
  };
  const worker = import.meta.url.endsWith(".ts")
    ? new Worker(new URL("./workers/workers.ts", import.meta.url), {
        workerData,
      })
    : new Worker(new URL("./workers/workers.js", import.meta.url), {
        workerData,
      });
  worker.unref();

  const post = (msg: MainToWorkerMessage): void => {
    worker.postMessage(msg);
  };

  worker.on("message", (msg: WorkerToMainMessage) => {
    if (msg.type === WorkerMessageType.Listening) {
      boundPort = msg.port;
      resolveReady?.(msg.port);
      resolveReady = null;
      return;
    }

    if (msg.type === WorkerMessageType.Clients) {
      clientCount = msg.count;
      return;
    }

    if (msg.type === WorkerMessageType.Closed) {
      resolveClosed?.();
      resolveClosed = null;
      return;
    }

    if (msg.type === WorkerMessageType.Rpc) {
      if (msg.op === InspectorRpcOp.Select) {
        if (
          typeof msg.windowId !== "number" ||
          typeof msg.stableId !== "number"
        ) {
          post({
            type: MainMessageType.RpcResult,
            id: msg.id,
            status: 400,
            body: {
              ok: false,
              error: "windowId and stableId are required numbers",
            },
          });
          return;
        }
        selection = { windowId: msg.windowId, stableId: msg.stableId };
        for (const window of app.all) window.paintOverlay = null;
        const window = windowOf(msg.windowId);
        if (!window) {
          post({
            type: MainMessageType.RpcResult,
            id: msg.id,
            status: 404,
            body: { ok: false, error: "no such window" },
          });
          return;
        }
        const { stableId } = msg;
        window.paintOverlay = (gpu: Painter, target) => {
          const node = target.layoutIndex.get(stableId);
          if (node) drawSelectionOutline(gpu, node);
        };
        post({
          type: MainMessageType.RpcResult,
          id: msg.id,
          status: 200,
          body: { ok: true },
        });
        return;
      }

      if (msg.op === InspectorRpcOp.Clear) {
        selection = null;
        for (const window of app.all) window.paintOverlay = null;
        post({
          type: MainMessageType.RpcResult,
          id: msg.id,
          status: 200,
          body: { ok: true },
        });
        return;
      }

      if (msg.op === InspectorRpcOp.NodeDetail) {
        const window = windowOf(msg.windowId);
        const detail = window ? nodeDetail(window, msg.stableId) : null;
        if (!detail) {
          post({
            type: MainMessageType.RpcResult,
            id: msg.id,
            status: 404,
            body: { error: "no such node" },
          });
          return;
        }
        post({
          type: MainMessageType.RpcResult,
          id: msg.id,
          status: 200,
          body: detail,
        });
      }
    }
  });

  const frameTimer = setInterval(() => {
    if (clientCount === 0) return;
    post({
      type: MainMessageType.Broadcast,
      event: "frame",
      payload: {
        frame: app.frames,
        windows: app.all.map((window) => ({
          windowId: window.id,
          title: window.title,
          drawCalls: window.renderer.stats.drawCalls,
          vertices: window.renderer.stats.vertices,
          fontCache: window.font.cacheSize,
          nodes: window.layoutIndex.size,
        })),
        selected: selection,
      },
    });
  }, options.frameIntervalMs ?? FRAME_EVENT_MS);

  const treeTimer = setInterval(() => {
    if (clientCount === 0) return;
    const snapshot: TreeSnapshot = {
      frame: app.frames,
      windows: app.all.map(snapshotWindow),
    };
    post({
      type: MainMessageType.Broadcast,
      event: "tree",
      payload: snapshot,
    });
  }, options.treeIntervalMs ?? TREE_EVENT_MS);

  return {
    get port(): number {
      return boundPort;
    },
    ready,
    async close(): Promise<void> {
      clearInterval(frameTimer);
      clearInterval(treeTimer);
      await new Promise<void>((resolve) => {
        resolveClosed = resolve;
        post({ type: MainMessageType.Close });
      });
      await worker.terminate();
    },
  };
}

/** 2px accent bars along the node's screen-space rect — flying-pan's
 *  selection highlight shape. */
function drawSelectionOutline(gpu: Painter, node: LayoutNode): void {
  const color = parseColor(ACCENT);
  const t = OUTLINE_PX;
  const x = node.screenX;
  const y = node.screenY;
  const w = node.width;
  const h = node.height;

  gpu.fillRect({ x, y, w, h: t, color });
  gpu.fillRect({ x, y: y + h - t, w, h: t, color });
  gpu.fillRect({ x, y, w: t, h, color });
  gpu.fillRect({ x: x + w - t, y, w: t, h, color });
}
