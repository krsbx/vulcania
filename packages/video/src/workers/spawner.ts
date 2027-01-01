import { createWorkerClient } from "@vulcania/worker";
import { VideoError } from "../error.ts";
import { WORKER_STATE } from "./constants.ts";
import { VideoWorkerOp } from "./enums.ts";
import type {
  VideoFramePayload,
  WorkerRequest,
  WorkerResponse,
} from "./types.ts";

export const videoWorkerClient = createWorkerClient<
  WorkerRequest,
  WorkerResponse
>({
  name: "Video",
  url: import.meta.url.endsWith(".ts")
    ? new URL("./workers.ts", import.meta.url)
    : new URL("./workers.js", import.meta.url),
  state: WORKER_STATE,
  mapError: (res) => new VideoError(res.code, res.error),
  mapResult: (res) => {
    switch (res.type) {
      case VideoWorkerOp.Open:
        return res.info;

      case VideoWorkerOp.ReadVideo:
      case VideoWorkerOp.ReadAudio: {
        const payload: VideoFramePayload = {
          status: res.status,
          ptsMs: res.ptsMs,
          bytes: res.bytes,
          data: new Uint8Array(res.buffer, 0, res.bytes),
        };
        return payload;
      }

      case VideoWorkerOp.Seek:
      case VideoWorkerOp.Close:
        return undefined;
    }
  },
});

export function runInVideoWorker<T>(
  buildRequest: (id: number) => WorkerRequest
): Promise<T> {
  return videoWorkerClient.run<T>(buildRequest);
}
