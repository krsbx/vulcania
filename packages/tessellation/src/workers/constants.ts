import type { PendingJob, WorkerState } from "./types.ts";

export const WORKER_STATE: WorkerState = {
  pending: new Map<number, PendingJob>(),
  nextJobId: 1,
  worker: null,
};
