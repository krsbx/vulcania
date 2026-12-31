import { describe, expect, test } from "bun:test";
import { Path2D } from "../path2d/index.ts";
import {
  parseSvgDocumentAsync,
  terminateTessellationWorker,
  tessellatePathAsync,
} from "./async.ts";
import { WORKER_STATE } from "./constants.ts";

describe("async worker API", () => {
  test("rejects pending jobs and terminates active worker", async () => {
    let terminated = false;
    const fakeWorker = {
      terminate: async (): Promise<number> => {
        terminated = true;
        return 0;
      },
    };

    const previousWorker = WORKER_STATE.worker;
    WORKER_STATE.worker = fakeWorker as never;

    let rejected: unknown = null;
    WORKER_STATE.pending.set(999, {
      resolve: () => {},
      reject: (err) => {
        rejected = err;
      },
    });

    try {
      await terminateTessellationWorker();
      expect(terminated).toBe(true);
      expect(WORKER_STATE.worker).toBeNull();
      expect(WORKER_STATE.pending.size).toBe(0);
      expect(rejected).toBeInstanceOf(Error);
    } finally {
      WORKER_STATE.worker = previousWorker;
    }
  });

  test("tessellatePathAsync and parseSvgDocumentAsync run on worker", async () => {
    try {
      const path = new Path2D().rect({ x: 0, y: 0, width: 10, height: 10 });
      const mesh = await tessellatePathAsync([...path.commands], {
        tolerance: 0.5,
      });
      expect(mesh.vertexCount).toBe(6);

      const scene = await parseSvgDocumentAsync(
        `<svg width="10" height="10" viewBox="0 0 10 10"><rect width="10" height="10" /></svg>`
      );
      expect(scene.items).toHaveLength(1);
    } finally {
      await terminateTessellationWorker();
    }
  });
});
