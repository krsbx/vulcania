import type { Worker } from "node:worker_threads";
import type { VideoErrorCode, VideoReadStatus } from "../enums.ts";
import type { VideoInfo } from "../types.ts";
import type { VideoWorkerOp } from "./enums.ts";

export interface PendingJob {
  resolve: (value: never) => void;
  reject: (reason: unknown) => void;
}

export interface VideoFramePayload {
  status: VideoReadStatus;
  ptsMs: number;
  bytes: number;
  data: Uint8Array;
}

export interface OpenRequest {
  id: number;
  type: typeof VideoWorkerOp.Open;
  path: string;
}

export interface ReadVideoRequest {
  id: number;
  type: typeof VideoWorkerOp.ReadVideo;
  capacity: number;
}

export interface ReadAudioRequest {
  id: number;
  type: typeof VideoWorkerOp.ReadAudio;
  capacity: number;
}

export interface SeekRequest {
  id: number;
  type: typeof VideoWorkerOp.Seek;
  ptsMs: number;
}

export interface CloseRequest {
  id: number;
  type: typeof VideoWorkerOp.Close;
}

export type WorkerRequest =
  | OpenRequest
  | ReadVideoRequest
  | ReadAudioRequest
  | SeekRequest
  | CloseRequest;

export interface OpenResponse {
  id: number;
  ok: true;
  type: typeof VideoWorkerOp.Open;
  info: VideoInfo;
}

export interface ChunkResponse {
  id: number;
  ok: true;
  type: typeof VideoWorkerOp.ReadVideo | typeof VideoWorkerOp.ReadAudio;
  status: VideoReadStatus;
  ptsMs: number;
  bytes: number;
  buffer: ArrayBuffer;
}

export interface VoidResponse {
  id: number;
  ok: true;
  type: typeof VideoWorkerOp.Seek | typeof VideoWorkerOp.Close;
}

export interface ErrorResponse {
  id: number;
  ok: false;
  code: VideoErrorCode;
  error: string;
}

export type WorkerResponse =
  | OpenResponse
  | ChunkResponse
  | VoidResponse
  | ErrorResponse;

export interface WorkerState {
  pending: Map<number, PendingJob>;
  nextJobId: number;
  worker: Worker | null;
}