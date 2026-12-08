import type { Worker } from "node:worker_threads";
import type { parseSvgDocument } from "../svg/parse-document.ts";
import type { PathCommand, TessellateOptions } from "../types.ts";
import type { TessellationWorkerOp } from "./enums.ts";

export interface AsyncTriangleList {
  positions: Float32Array;
  vertexCount: number;
}

export interface PendingJob {
  resolve: (value: never) => void;
  reject: (reason: unknown) => void;
}

export type WorkerRequest =
  | {
      id: number;
      type: typeof TessellationWorkerOp.TessellatePath;
      commands: PathCommand[];
      options?: TessellateOptions;
    }
  | {
      id: number;
      type: typeof TessellationWorkerOp.ParseSvgDocument;
      svg: string;
    };

export type WorkerResponse =
  | {
      id: number;
      ok: true;
      type: typeof TessellationWorkerOp.TessellatePath;
      positions: Float32Array;
      vertexCount: number;
    }
  | {
      id: number;
      ok: true;
      type: typeof TessellationWorkerOp.ParseSvgDocument;
      scene: ReturnType<typeof parseSvgDocument>;
    }
  | {
      id: number;
      ok: false;
      error: string;
    };

export interface WorkerState {
  pending: Map<number, PendingJob>;
  nextJobId: number;
  worker: Worker | null;
}
