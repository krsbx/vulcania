import type { Worker } from "node:worker_threads";
import type { GenerateToneOptions } from "../tone.ts";
import type { WavData } from "../types.ts";
import type { AudioWorkerOp } from "./enums.ts";

export type MixAudioHandle = NonNullable<
  ReturnType<
    import("@vulcania/bindings").MixerSymbols["MIX_LoadAudio"]
  >
>;

export type MixerHandle = NonNullable<
  Parameters<
    import("@vulcania/bindings").MixerSymbols["MIX_LoadAudio"]
  >[0]
>;

export interface PendingJob {
  resolve: (value: never) => void;
  reject: (reason: unknown) => void;
}

export interface ParseWavRequest {
  id: number;
  type: typeof AudioWorkerOp.ParseWav;
  data: Uint8Array;
}

export interface GenerateToneRequest {
  id: number;
  type: typeof AudioWorkerOp.GenerateTone;
  options: GenerateToneOptions;
}

export interface LoadMixAudioRequest {
  id: number;
  type: typeof AudioWorkerOp.LoadMixAudio;
  mixerPtr: number | null;
  path: string;
  predecode: boolean;
}

export type WorkerRequest =
  | ParseWavRequest
  | GenerateToneRequest
  | LoadMixAudioRequest;

export interface ParseWavResponse {
  id: number;
  ok: true;
  type: typeof AudioWorkerOp.ParseWav;
  wav: WavData;
}

export interface GenerateToneResponse {
  id: number;
  ok: true;
  type: typeof AudioWorkerOp.GenerateTone;
  pcm: Uint8Array;
}

export interface LoadMixAudioResponse {
  id: number;
  ok: true;
  type: typeof AudioWorkerOp.LoadMixAudio;
  audioPtr: number;
}

export interface ErrorResponse {
  id: number;
  ok: false;
  error: string;
}

export type WorkerResponse =
  | ParseWavResponse
  | GenerateToneResponse
  | LoadMixAudioResponse
  | ErrorResponse;

export interface WorkerState {
  pending: Map<number, PendingJob>;
  nextJobId: number;
  worker: Worker | null;
}
