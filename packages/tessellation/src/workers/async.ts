import type { SvgScene } from "../svg/types.ts";
import type { PathCommand, TessellateOptions } from "../types.ts";
import { TessellationWorkerOp } from "./enums.ts";
import { runInWorker, tessellationWorkerClient } from "./spawner.ts";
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
  await tessellationWorkerClient.terminate();
}
