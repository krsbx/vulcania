import { parentPort } from "node:worker_threads";
import { parseSvgDocument } from "../svg/parse-document.ts";
import { tessellatePath } from "../tesselate/index.ts";
import { TessellationWorkerOp } from "./enums.ts";
import type { WorkerRequest, WorkerResponse } from "./types.ts";

if (parentPort) {
  const port = parentPort;
  port.on("message", (req: WorkerRequest) => {
    try {
      if (req.type === TessellationWorkerOp.TessellatePath) {
        const result = tessellatePath({ commands: req.commands }, req.options);
        const positions = new Float32Array(result.positions);

        port.postMessage(
          {
            id: req.id,
            ok: true,
            type: TessellationWorkerOp.TessellatePath,
            positions,
            vertexCount: result.vertexCount,
          } satisfies WorkerResponse,
          [positions.buffer]
        );
        return;
      }

      if (req.type === TessellationWorkerOp.ParseSvgDocument) {
        const scene = parseSvgDocument(req.svg);

        port.postMessage({
          id: req.id,
          ok: true,
          type: TessellationWorkerOp.ParseSvgDocument,
          scene,
        } satisfies WorkerResponse);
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
