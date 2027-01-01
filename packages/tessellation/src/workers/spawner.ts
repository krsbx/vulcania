import { createWorkerClient } from "@vulcania/worker";
import { WORKER_STATE } from "./constants.ts";
import { TessellationWorkerOp } from "./enums.ts";
import type { WorkerRequest, WorkerResponse } from "./types.ts";

export const tessellationWorkerClient = createWorkerClient<
  WorkerRequest,
  WorkerResponse
>({
  name: "Tessellation",
  url: import.meta.url.endsWith(".ts")
    ? new URL("./workers.ts", import.meta.url)
    : new URL("./workers.js", import.meta.url),
  state: WORKER_STATE,
  mapResult: (res) => {
    if (res.type === TessellationWorkerOp.TessellatePath) {
      return {
        positions: res.positions,
        vertexCount: res.vertexCount,
      };
    }
    return res.scene;
  },
});

export function runInWorker<T>(
  buildRequest: (id: number) => WorkerRequest
): Promise<T> {
  return tessellationWorkerClient.run<T>(buildRequest);
}
