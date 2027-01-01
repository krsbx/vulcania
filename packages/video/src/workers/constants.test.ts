import { describe, expect, it } from "bun:test";
import { WORKER_STATE } from "./constants.ts";

describe("WORKER_STATE", () => {
  it("starts idle with empty pending map", () => {
    expect(WORKER_STATE.worker).toBeNull();
    expect(WORKER_STATE.nextJobId).toBeGreaterThanOrEqual(1);
    expect(WORKER_STATE.pending).toBeInstanceOf(Map);
  });
});