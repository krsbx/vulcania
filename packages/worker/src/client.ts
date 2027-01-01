import { Worker } from "node:worker_threads";
import type {
  CreateWorkerClientOptions,
  PendingWorkerJob,
  WorkerClient,
  WorkerClientState,
  WorkerRequestBase,
  WorkerResponseBase,
} from "./types.ts";

function defaultCreateWorker(url: URL): Worker {
  return new Worker(url);
}

function defaultMapError(res: { error: string }): Error {
  return new Error(res.error);
}

function rejectAllPending(state: WorkerClientState, err: Error): void {
  for (const job of state.pending.values()) {
    job.reject(err);
  }
  state.pending.clear();
}

export function createWorkerClient<
  Req extends WorkerRequestBase,
  Res extends WorkerResponseBase,
>(options: CreateWorkerClientOptions<Res>): WorkerClient<Req> {
  const createWorker = options.createWorker ?? defaultCreateWorker;
  const mapError = options.mapError ?? defaultMapError;
  const state: WorkerClientState = options.state ?? {
    worker: null,
    nextJobId: 1,
    pending: new Map<number, PendingWorkerJob>(),
  };

  function getWorker(): Worker {
    if (state.worker) return state.worker;

    const instance = createWorker(options.url);
    instance.unref();

    instance.on("message", (res: Res) => {
      const job = state.pending.get(res.id);
      if (!job) return;
      state.pending.delete(res.id);

      if (!res.ok) {
        job.reject(mapError(res as Extract<Res, { ok: false }>));
        return;
      }

      job.resolve(options.mapResult(res as Extract<Res, { ok: true }>) as never);
    });

    instance.on("error", (err: Error) => {
      rejectAllPending(state, err);
      state.worker = null;
    });

    instance.on("exit", (code: number) => {
      if (state.pending.size > 0) {
        rejectAllPending(
          state,
          new Error(`${options.name} worker exited with code ${code}`)
        );
      }
      state.worker = null;
    });

    state.worker = instance;
    return instance;
  }

  function run<T>(
    buildRequest: (id: number) => Req,
    transferList?: ArrayBuffer[]
  ): Promise<T> {
    const id = state.nextJobId++;
    const worker = getWorker();

    return new Promise<T>((resolve, reject) => {
      state.pending.set(id, {
        resolve: resolve as (value: never) => void,
        reject,
      });

      if (transferList && transferList.length > 0) {
        worker.postMessage(buildRequest(id), transferList);
      } else {
        worker.postMessage(buildRequest(id));
      }
    });
  }

  async function terminate(): Promise<void> {
    const existing = state.worker;
    if (!existing) return;

    state.worker = null;
    rejectAllPending(state, new Error(`${options.name} worker terminated`));
    await existing.terminate();
  }

  return { run, terminate };
}
