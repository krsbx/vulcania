import { describe, expect, test } from "bun:test";
import { WORKER_STATE } from "./constants.ts";

describe("WORKER_STATE", () => {
  test("initializes pending map and job id counter", () => {
    expect(WORKER_STATE.pending).toBeInstanceOf(Map);
    expect(typeof WORKER_STATE.nextJobId).toBe("number");
  });
});
