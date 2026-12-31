import type { App } from "@vulcania/app";
import { beforeEach, describe, expect, it } from "bun:test";
import { RUNTIME_STATE } from "./constants.ts";
import { run } from "./runner.ts";

beforeEach(() => {
  RUNTIME_STATE.app = null;
  RUNTIME_STATE.frameBody = null;
  RUNTIME_STATE.goodBody = null;
  RUNTIME_STATE.failedBody = null;
  RUNTIME_STATE.loop = null;
  RUNTIME_STATE.pendingRun = null;
  RUNTIME_STATE.onRun = null;
  RUNTIME_STATE.handlers = {};
});

describe("run", () => {
  it("sets frameBody, triggers onRun, starts loop once, and resolves on quit", async () => {
    let onRunCalled = false;
    let onQuitError: unknown = "sentinel";
    RUNTIME_STATE.onRun = () => {
      onRunCalled = true;
    };
    RUNTIME_STATE.handlers = {
      onQuit: (error) => {
        onQuitError = error;
      },
    };

    let finishLoop!: () => void;
    let realRunCalls = 0;
    const realRun: App["run"] = () => {
      realRunCalls++;
      return new Promise<void>((resolve) => {
        finishLoop = resolve;
      });
    };

    const body1 = (): void => {};
    const body2 = (): void => {};
    void run(realRun, body1);
    const p2 = run(realRun, body2);

    expect(onRunCalled).toBe(true);
    expect(RUNTIME_STATE.frameBody).toBe(body2);
    expect(realRunCalls).toBe(1);

    finishLoop();
    await p2;
    expect(onQuitError).toBeUndefined();
  });

  it("rejects pendingRun and forwards error to onQuit when loop rejects", async () => {
    let onQuitError: unknown;
    RUNTIME_STATE.handlers = {
      onQuit: (error) => {
        onQuitError = error;
      },
    };

    const boom = new Error("loop crash");
    const realRun: App["run"] = () => Promise.reject(boom);

    await expect(run(realRun, () => {})).rejects.toBe(boom);
    expect(onQuitError).toBe(boom);
  });
});
