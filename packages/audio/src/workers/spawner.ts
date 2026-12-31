import { Worker } from "node:worker_threads";
import { WORKER_STATE } from "./constants.ts";
import { AudioWorkerOp } from "./enums.ts";
import type { WorkerRequest, WorkerResponse } from "./types.ts";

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
      job.reject(new Error(res.error));
      return;
    }

    switch (res.type) {
      case AudioWorkerOp.ParseWav:
        job.resolve(res.wav as never);
        return;

      case AudioWorkerOp.GenerateTone:
        job.resolve(res.pcm as never);
        return;

      case AudioWorkerOp.LoadMixAudio:
        job.resolve(res.audioPtr as never);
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
      const err = new Error(`Audio worker exited with code ${code}`);

      for (const job of WORKER_STATE.pending.values()) job.reject(err);
      WORKER_STATE.pending.clear();
    }

    WORKER_STATE.worker = null;
  });

  WORKER_STATE.worker = instance;
  return instance;
}

export function runInAudioWorker<T>(
  buildRequest: (id: number) => WorkerRequest,
  transferList?: ArrayBuffer[]
): Promise<T> {
  const id = WORKER_STATE.nextJobId++;
  const w = getWorker();

  return new Promise<T>((resolve, reject) => {
    WORKER_STATE.pending.set(id, {
      resolve: resolve as (value: never) => void,
      reject,
    });

    if (transferList && transferList.length > 0) {
      w.postMessage(buildRequest(id), transferList);
    } else {
      w.postMessage(buildRequest(id));
    }
  });
}
