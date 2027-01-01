import { createWorkerClient } from "@vulcania/worker";
import { WORKER_STATE } from "./constants.ts";
import { ImageWorkerOp } from "./enums.ts";
import type { WorkerRequest, WorkerResponse } from "./types.ts";

export const imageWorkerClient = createWorkerClient<
  WorkerRequest,
  WorkerResponse
>({
  name: "Image",
  url: import.meta.url.endsWith(".ts")
    ? new URL("./workers.ts", import.meta.url)
    : new URL("./workers.js", import.meta.url),
  state: WORKER_STATE,
  mapResult: (res) => {
    switch (res.type) {
      case ImageWorkerOp.LoadFile:
      case ImageWorkerOp.LoadMemory:
      case ImageWorkerOp.LoadSizedSvg:
        return res.surfacePtr;

      case ImageWorkerOp.SaveFile:
        return undefined;

      case ImageWorkerOp.LoadAnimation:
        return res.animationPtr;

      case ImageWorkerOp.ProbeFormat:
        return res.format;
    }
  },
});

export function runInImageWorker<T>(
  buildRequest: (id: number) => WorkerRequest,
  transferList?: ArrayBuffer[]
): Promise<T> {
  return imageWorkerClient.run<T>(buildRequest, transferList);
}
