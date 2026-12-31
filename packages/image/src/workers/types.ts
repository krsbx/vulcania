import type { Worker } from "node:worker_threads";

export interface PendingJob {
  resolve: (surfacePtr: number) => void;
  reject: (reason: unknown) => void;
}

export interface WorkerRequest {
  id: number;
  file: string;
}

export type WorkerResponse =
  | {
      id: number;
      ok: true;
      surfacePtr: number;
    }
  | {
      id: number;
      ok: false;
      error: string;
    };

export interface WorkerState {
  pending: Map<number, PendingJob>;
  nextJobId: number;
  worker: Worker | null;
}
