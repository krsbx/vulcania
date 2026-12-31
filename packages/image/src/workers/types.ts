import type { ImageSymbols, SdlSymbols } from "@vulcania/bindings";
import type { Worker } from "node:worker_threads";
import type {
  ImageProbeFormat,
  ImageSaveFormat,
  ImageWorkerOp,
} from "./enums.ts";

export type SurfaceHandle = NonNullable<ReturnType<ImageSymbols["IMG_Load"]>>;
export type AnimationHandle = NonNullable<
  ReturnType<ImageSymbols["IMG_LoadAnimation"]>
>;
export type IoStreamHandle = NonNullable<
  ReturnType<SdlSymbols["SDL_IOFromFile"]>
>;

export interface SaveImageOptions {
  format?: ImageSaveFormat;
  /** Used for lossy formats (`avif`, `jpg`). Defaults to 90. */
  quality?: number;
}

export interface PendingJob {
  resolve: (value: never) => void;
  reject: (reason: unknown) => void;
}

export interface LoadFileRequest {
  id: number;
  type: typeof ImageWorkerOp.LoadFile;
  file: string;
}

export interface LoadMemoryRequest {
  id: number;
  type: typeof ImageWorkerOp.LoadMemory;
  data: Uint8Array;
  format?: string;
}

export interface LoadSizedSvgRequest {
  id: number;
  type: typeof ImageWorkerOp.LoadSizedSvg;
  file: string;
  width: number;
  height: number;
}

export interface SaveFileRequest {
  id: number;
  type: typeof ImageWorkerOp.SaveFile;
  surfacePtr: number;
  file: string;
  format?: ImageSaveFormat;
  quality?: number;
}

export interface LoadAnimationRequest {
  id: number;
  type: typeof ImageWorkerOp.LoadAnimation;
  file: string;
}

export interface ProbeFormatRequest {
  id: number;
  type: typeof ImageWorkerOp.ProbeFormat;
  file: string;
}

export type WorkerRequest =
  | LoadFileRequest
  | LoadMemoryRequest
  | LoadSizedSvgRequest
  | SaveFileRequest
  | LoadAnimationRequest
  | ProbeFormatRequest;

export interface SurfaceResponse {
  id: number;
  ok: true;
  type:
    | typeof ImageWorkerOp.LoadFile
    | typeof ImageWorkerOp.LoadMemory
    | typeof ImageWorkerOp.LoadSizedSvg;
  surfacePtr: number;
}

export interface SaveFileResponse {
  id: number;
  ok: true;
  type: typeof ImageWorkerOp.SaveFile;
}

export interface LoadAnimationResponse {
  id: number;
  ok: true;
  type: typeof ImageWorkerOp.LoadAnimation;
  animationPtr: number;
}

export interface ProbeFormatResponse {
  id: number;
  ok: true;
  type: typeof ImageWorkerOp.ProbeFormat;
  format: ImageProbeFormat | null;
}

export interface ErrorResponse {
  id: number;
  ok: false;
  error: string;
}

export type WorkerResponse =
  | SurfaceResponse
  | SaveFileResponse
  | LoadAnimationResponse
  | ProbeFormatResponse
  | ErrorResponse;

export interface WorkerState {
  pending: Map<number, PendingJob>;
  nextJobId: number;
  worker: Worker | null;
}
