import { mixer, sdl } from "@vulcania/bindings";
import { parentPort } from "node:worker_threads";
import { generateTone } from "../tone.ts";
import { parseWav } from "../wav/index.ts";
import { AudioWorkerOp } from "./enums.ts";
import type { MixerHandle, WorkerRequest, WorkerResponse } from "./types.ts";

if (parentPort) {
  const port = parentPort;
  port.on("message", (req: WorkerRequest) => {
    try {
      switch (req.type) {
        case AudioWorkerOp.ParseWav: {
          const wav = parseWav(req.data);
          port.postMessage(
            {
              id: req.id,
              ok: true,
              type: req.type,
              wav,
            } satisfies WorkerResponse,
            [wav.data.buffer as ArrayBuffer]
          );
          return;
        }

        case AudioWorkerOp.GenerateTone: {
          const pcm = generateTone(req.options);
          port.postMessage(
            {
              id: req.id,
              ok: true,
              type: req.type,
              pcm,
            } satisfies WorkerResponse,
            [pcm.buffer as ArrayBuffer]
          );
          return;
        }

        case AudioWorkerOp.LoadMixAudio: {
          const mixerHandle =
            req.mixerPtr === null
              ? null
              : (req.mixerPtr as unknown as MixerHandle);
          const audio = mixer.MIX_LoadAudio({
            mixer: mixerHandle,
            path: req.path,
            predecode: req.predecode,
          });
          if (!audio) {
            throw new Error(
              sdl.SDL_GetError() || `MIX_LoadAudio failed for ${req.path}`
            );
          }
          port.postMessage({
            id: req.id,
            ok: true,
            type: req.type,
            audioPtr: Number(audio),
          } satisfies WorkerResponse);
          return;
        }
      }
    } catch (error) {
      port.postMessage({
        id: req.id,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      } satisfies WorkerResponse);
    }
  });
}
