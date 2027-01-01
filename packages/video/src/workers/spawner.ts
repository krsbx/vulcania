import { Worker } from "node:worker_threads";
import { VideoError } from "../error.ts";
import { WORKER_STATE } from "./constants.ts";
import { VideoWorkerOp } from "./enums.ts";
import type {
  VideoFramePayload,
  WorkerRequest,
  WorkerResponse,
} from "./types.ts";

function getWorker(): Worker {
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
      job.reject(new VideoError(res.code, res.error));
      return;
    }

    switch (res.type) {
      case VideoWorkerOp.Open:
        job.resolve(res.info as never);
        return;

      case VideoWorkerOp.ReadVideo:
      case VideoWorkerOp.ReadAudio: {
        const payload: VideoFramePayload = {
          status: res.status,
          ptsMs: res.ptsMs,
          bytes: res.bytes,
          data: new Uint8Array(res.buffer, 0, res.bytes),
        };

        job.resolve(payload as never);
        return;
      }

      case VideoWorkerOp.Seek:
      case VideoWorkerOp.Close:
        job.resolve(undefined as never);
        return;
    }
  });

  instance.on("error", (err) => {
    for (const job of WORKER_STATE.pending.values()) job.reject(err);

    WORKER_STATE.pending.clear();
    WORKER_STATE.worker = null;
  });

  instance.on("exit", (code) => {
    if (WORKER_STATE.pending.size > 0) {
      const err = new Error(`Video worker exited with code ${code}`);

      for (const job of WORKER_STATE.pending.values()) job.reject(err);

      WORKER_STATE.pending.clear();
    }

    WORKER_STATE.worker = null;
  });

  WORKER_STATE.worker = instance;

  return instance;
}

export function runInVideoWorker<T>(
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
