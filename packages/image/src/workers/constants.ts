import type { WorkerState } from "./types.ts";

export const WORKER_STATE: WorkerState = {
  worker: null,
  nextJobId: 1,
  pending: new Map(),
};
