import { describe, expect, test } from "bun:test";
import { WORKER_STATE } from "./constants.ts";

describe("audio WORKER_STATE", () => {
  test("initializes with null worker, job id >= 1, and pending Map", () => {
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.nextJobId).toBeGreaterThanOrEqual(1);
    expect(WORKER_STATE.pending).toBeInstanceOf(Map);
  });
});
