import { createWorkerClient } from "@vulcania/worker";
import { WORKER_STATE } from "./constants.ts";
import { AudioWorkerOp } from "./enums.ts";
import type { WorkerRequest, WorkerResponse } from "./types.ts";

export const audioWorkerClient = createWorkerClient<
  WorkerRequest,
  WorkerResponse
>({
  name: "Audio",
  url: import.meta.url.endsWith(".ts")
    ? new URL("./workers.ts", import.meta.url)
    : new URL("./workers.js", import.meta.url),
  state: WORKER_STATE,
  mapResult: (res) => {
    switch (res.type) {
      case AudioWorkerOp.ParseWav:
        return res.wav;

      case AudioWorkerOp.GenerateTone:
        return res.pcm;

      case AudioWorkerOp.LoadMixAudio:
        return res.audioPtr;
    }
  },
});

export function runInAudioWorker<T>(
  buildRequest: (id: number) => WorkerRequest,
  transferList?: ArrayBuffer[]
): Promise<T> {
  return audioWorkerClient.run<T>(buildRequest, transferList);
}
