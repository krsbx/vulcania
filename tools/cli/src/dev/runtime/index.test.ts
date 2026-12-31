import type { App } from "@vulcania/app";
import { beforeEach, describe, expect, it } from "bun:test";
import { RUNTIME_STATE } from "./constants.ts";
import { RUNTIME_URL, wrapApp } from "./index.ts";

class FakeApp {
  public readonly options: unknown;
  public runCalls = 0;

  public constructor(options?: unknown) {
    this.options = options;
  }

  public async run(_cb: (app: FakeApp) => void): Promise<void> {
    this.runCalls++;
  }
}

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

describe("wrapApp", () => {
  it("exports RUNTIME_URL as a module URL", () => {
    expect(RUNTIME_URL).toMatch(/^file:/);
  });

  it("constructs once, notifies onApp, wraps run, and reuses instance", async () => {
    let seenApp: App | null = null;
    RUNTIME_STATE.handlers = {
      onApp: (app) => {
        seenApp = app;
      },
    };

    const WrappedApp = wrapApp(FakeApp as unknown as typeof App);
    const first = new (WrappedApp as unknown as typeof FakeApp)();
    const second = new (WrappedApp as unknown as typeof FakeApp)();

    expect(second).toBe(first);
    expect(seenApp as App | null).toBe(first as unknown as App);

    // Trigger wrapped app.run
    const pending = first.run(() => {});
    await new Promise((r) => setTimeout(r, 10));
    await pending;

    expect(first.runCalls).toBe(1);
  });
});
