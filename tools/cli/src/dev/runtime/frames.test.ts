import type { App } from "@vulcania/app";
import { beforeEach, describe, expect, it, spyOn } from "bun:test";
import { RUNTIME_STATE } from "./constants.ts";
import { safeFrame } from "./frames.ts";

const fakeApp = {} as App;

beforeEach(() => {
  RUNTIME_STATE.frameBody = null;
  RUNTIME_STATE.goodBody = null;
  RUNTIME_STATE.failedBody = null;
});

describe("safeFrame", () => {
  it("returns immediately when no frameBody is set", () => {
    expect(() => safeFrame(fakeApp)).not.toThrow();
    expect(RUNTIME_STATE.goodBody).toBeNull();
  });

  it("runs frameBody and records it as goodBody", () => {
    let called = false;
    const body = (): void => {
      called = true;
    };
    RUNTIME_STATE.frameBody = body;

    safeFrame(fakeApp);

    expect(called).toBe(true);
    expect(RUNTIME_STATE.goodBody).toBe(body);
  });

  it("logs a throwing frameBody once and falls back to goodBody", () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const goodBody = (): void => {};
      const badBody = (): void => {
        throw new Error("render boom");
      };

      RUNTIME_STATE.goodBody = goodBody;
      RUNTIME_STATE.frameBody = badBody;

      safeFrame(fakeApp);
      expect(errSpy).toHaveBeenCalledTimes(1);
      expect(RUNTIME_STATE.failedBody).toBe(badBody);
      expect(RUNTIME_STATE.frameBody).toBe(goodBody);

      // Calling again with same failedBody does not log a second time
      RUNTIME_STATE.frameBody = badBody;
      safeFrame(fakeApp);
      expect(errSpy).toHaveBeenCalledTimes(1);
    } finally {
      errSpy.mockRestore();
    }
  });
});
