import type { VideoInfo } from "../types.ts";
import { WORKER_STATE } from "./constants.ts";
import { VideoWorkerOp } from "./enums.ts";
import { runInVideoWorker } from "./spawner.ts";
import type { VideoFramePayload } from "./types.ts";

export function openVideoAsync(path: string): Promise<VideoInfo> {
  return runInVideoWorker<VideoInfo>((id) => ({
    id,
    type: VideoWorkerOp.Open,
    path,
  }));
}

export function readVideoFrameAsync(
  capacity: number
): Promise<VideoFramePayload> {
  return runInVideoWorker<VideoFramePayload>((id) => ({
    id,
    type: VideoWorkerOp.ReadVideo,
    capacity,
  }));
}

export function readAudioChunkAsync(
  capacity: number
): Promise<VideoFramePayload> {
  return runInVideoWorker<VideoFramePayload>((id) => ({
    id,
    type: VideoWorkerOp.ReadAudio,
    capacity,
  }));
}

export function seekVideoAsync(ptsMs: number): Promise<void> {
  return runInVideoWorker<void>((id) => ({
    id,
    type: VideoWorkerOp.Seek,
    ptsMs,
  }));
}

export function closeVideoAsync(): Promise<void> {
  return runInVideoWorker<void>((id) => ({
    id,
    type: VideoWorkerOp.Close,
  }));
}

export async function terminateVideoWorker(): Promise<void> {
  const existing = WORKER_STATE.worker;

  if (!existing) return;

  WORKER_STATE.worker = null;
  WORKER_STATE.pending.clear();

  await existing.terminate();
}
