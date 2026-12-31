import { describe, expect, test } from "bun:test";
import { terminateTessellationWorker } from "./async.ts";
import { WORKER_STATE } from "./constants.ts";

describe("terminateTessellationWorker", () => {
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
});
