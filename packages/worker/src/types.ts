import type { Worker } from "node:worker_threads";

export interface WorkerRequestBase {
  id: number;
}

export interface WorkerErrorResponse {
  id: number;
  ok: false;
  error: string;
}

export interface WorkerSuccessResponse {
  id: number;
  ok: true;
}

export type WorkerResponseBase = WorkerSuccessResponse | WorkerErrorResponse;

export interface PendingWorkerJob {
  resolve: (value: never) => void;
  reject: (reason?: unknown) => void;
}

export interface WorkerClientState {
  worker: Worker | null;
  nextJobId: number;
  pending: Map<number, PendingWorkerJob>;
}

export interface CreateWorkerClientOptions<Res extends WorkerResponseBase> {
  /** Human-readable worker name used in unexpected exit errors. */
  name: string;
  /** Worker entrypoint URL (keep `new URL("./workers.{ts,js}", import.meta.url)` inside caller package for bundler detection). */
  url: URL;
  /** Maps a successful response message to the promise resolution value. */
  mapResult: (res: Extract<Res, { ok: true }>) => unknown;
  /** Maps a failed response message to an Error instance. Defaults to `new Error(res.error)`. */
  mapError?: (res: Extract<Res, { ok: false }>) => Error;
  /** Optional factory override for unit testing. */
  createWorker?: (url: URL) => Worker;
  /** Optional state override for inspecting/resetting internal state in tests. */
  state?: WorkerClientState;
}

export interface WorkerClient<Req extends WorkerRequestBase> {
  run<T>(
    buildRequest: (id: number) => Req,
    transferList?: ArrayBuffer[]
  ): Promise<T>;
  terminate(): Promise<void>;
}
