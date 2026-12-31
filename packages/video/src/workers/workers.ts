import { parentPort } from "node:worker_threads";
import { WebMVideoBackend } from "../backend/index.ts";
import { VideoErrorCode } from "../enums.ts";
import { VideoError } from "../error.ts";
import { VideoWorkerOp } from "./enums.ts";
import type { WorkerRequest, WorkerResponse } from "./types.ts";

const backend = new WebMVideoBackend();

function postResponse(res: WorkerResponse, transfer: ArrayBuffer[] = []): void {
  parentPort?.postMessage(res, transfer);
}

parentPort?.on("message", (req: WorkerRequest) => {
  try {
    switch (req.type) {
      case VideoWorkerOp.Open: {
        const info = backend.open(req.path);
        postResponse({ id: req.id, ok: true, type: req.type, info });
        return;
      }

      case VideoWorkerOp.ReadVideo: {
        const buf = new Uint8Array(req.capacity);
        const result = backend.readVideo(buf);
        postResponse(
          {
            id: req.id,
            ok: true,
            type: req.type,
            status: result.status,
            ptsMs: result.ptsMs,
            bytes: result.bytes,
            buffer: buf.buffer,
          },
          [buf.buffer]
        );
        return;
      }

      case VideoWorkerOp.ReadAudio: {
        const buf = new Uint8Array(req.capacity);
        const result = backend.readAudio(buf);
        postResponse(
          {
            id: req.id,
            ok: true,
            type: req.type,
            status: result.status,
            ptsMs: result.ptsMs,
            bytes: result.bytes,
            buffer: buf.buffer,
          },
          [buf.buffer]
        );
        return;
      }

      case VideoWorkerOp.Seek: {
        backend.seek(req.ptsMs);
        postResponse({ id: req.id, ok: true, type: req.type });
        return;
      }

      case VideoWorkerOp.Close: {
        backend.close();
        postResponse({ id: req.id, ok: true, type: req.type });
        return;
      }
    }
  } catch (err) {
    postResponse({
      id: req.id,
      ok: false,
      code:
        err instanceof VideoError ? err.code : VideoErrorCode.DecodeError,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});