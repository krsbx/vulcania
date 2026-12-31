import { describe, expect, it } from "bun:test";
import { runtime } from "../../../../shared/runtime.ts";
import { RUNTIME_STATE } from "./constants.ts";

describe("runtime constants", () => {
  it("detects bun runtime when running under Bun", () => {
    expect(runtime).toBe("bun");
  });

  it("initializes RUNTIME_STATE with expected keys", () => {
    expect(RUNTIME_STATE).toHaveProperty("app");
    expect(RUNTIME_STATE).toHaveProperty("frameBody");
    expect(RUNTIME_STATE).toHaveProperty("goodBody");
    expect(RUNTIME_STATE).toHaveProperty("failedBody");
    expect(RUNTIME_STATE).toHaveProperty("loop");
    expect(RUNTIME_STATE).toHaveProperty("pendingRun");
    expect(RUNTIME_STATE).toHaveProperty("onRun");
    expect(RUNTIME_STATE).toHaveProperty("handlers");
  });
});
