import { Worker } from "node:worker_threads";
import { WORKER_STATE } from "./constants.ts";
import { TessellationWorkerOp } from "./enums.ts";
import type { WorkerRequest, WorkerResponse } from "./types.ts";

function getWorker(): Worker {
  // WORKER_STATE.worker is the single source of truth — terminate reads it
  const existing = WORKER_STATE.worker;
  if (existing) return existing;
  const instance = import.meta.url.endsWith(".ts")
    ? new Worker(new URL("./workers.ts", import.meta.url))
    : new Worker(new URL("./workers.js", import.meta.url));
  instance.unref();

  instance.on("message", (res: WorkerResponse) => {
    const job = WORKER_STATE.pending.get(res.id);

    if (!job) return;

    WORKER_STATE.pending.delete(res.id);

    if (!res.ok) {
      job.reject(new Error(res.error));
      return;
    }

    if (res.type === TessellationWorkerOp.TessellatePath) {
      job.resolve({
        positions: res.positions,
        vertexCount: res.vertexCount,
      } as never);
    } else {
      job.resolve(res.scene as never);
    }
  });

  instance.on("error", (err) => {
    for (const job of WORKER_STATE.pending.values()) job.reject(err);

    WORKER_STATE.pending.clear();

    WORKER_STATE.worker = null;
  });

  instance.on("exit", (code) => {
    if (WORKER_STATE.pending.size > 0) {
      const err = new Error(`Tessellation worker exited with code ${code}`);
      for (const job of WORKER_STATE.pending.values()) job.reject(err);
      WORKER_STATE.pending.clear();
    }
    WORKER_STATE.worker = null;
  });

  WORKER_STATE.worker = instance;
  return instance;
}

export function runInWorker<T>(
  buildRequest: (id: number) => WorkerRequest
): Promise<T> {
  const id = WORKER_STATE.nextJobId++;
  const w = getWorker();

  return new Promise<T>((resolve, reject) => {
    WORKER_STATE.pending.set(id, {
      resolve: resolve as (value: never) => void,
      reject,
    });

    w.postMessage(buildRequest(id));
  });
}
