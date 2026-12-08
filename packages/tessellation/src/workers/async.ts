import type { SvgScene } from "../svg/types.ts";
import type { PathCommand, TessellateOptions } from "../types.ts";
import { WORKER_STATE } from "./constants.ts";
import { TessellationWorkerOp } from "./enums.ts";
import { runInWorker } from "./spawner.ts";
import type { AsyncTriangleList } from "./types.ts";

/** Tessellate path commands on a background worker thread, transferring the resulting Float32Array zero-copy. */
export function tessellatePathAsync(
  commands: PathCommand[],
  options?: TessellateOptions
): Promise<AsyncTriangleList> {
  return runInWorker<AsyncTriangleList>((id) => ({
    id,
    type: TessellationWorkerOp.TessellatePath,
    commands,
    options,
  }));
}

/** Parse an SVG document on a background worker thread. */
export function parseSvgDocumentAsync(svg: string): Promise<SvgScene> {
  return runInWorker<SvgScene>((id) => ({
    id,
    type: TessellationWorkerOp.ParseSvgDocument,
    svg,
  }));
}

/** Terminate the background tessellation worker if running. */
export async function terminateTessellationWorker(): Promise<void> {
  if (!WORKER_STATE.worker) return;

  const current = WORKER_STATE.worker;

  WORKER_STATE.worker = null;

  for (const job of WORKER_STATE.pending.values()) {
    job.reject(new Error("Tessellation worker terminated"));
  }

  WORKER_STATE.pending.clear();

  await current.terminate();
}
