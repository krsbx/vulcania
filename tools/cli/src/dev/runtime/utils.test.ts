import type { App } from "@vulcania/app";
import { beforeEach, describe, expect, it } from "bun:test";
import { RUNTIME_STATE } from "./constants.ts";
import { configureRuntime, getApp, nextRun } from "./utils.ts";

beforeEach(() => {
  RUNTIME_STATE.app = null;
  RUNTIME_STATE.onRun = null;
  RUNTIME_STATE.handlers = {};
});

describe("runtime utils", () => {
  it("configureRuntime sets handlers on RUNTIME_STATE", () => {
    const onApp = (): void => {};
    configureRuntime({ onApp });
    expect(RUNTIME_STATE.handlers.onApp).toBe(onApp);
  });

  it("getApp returns the current app or null", () => {
    expect(getApp()).toBeNull();
    const fakeApp = {} as App;
    RUNTIME_STATE.app = fakeApp;
    expect(getApp()).toBe(fakeApp);
  });

  it("nextRun resolves when RUNTIME_STATE.onRun is invoked", async () => {
    const promise = nextRun();
    expect(typeof RUNTIME_STATE.onRun).toBe("function");
    RUNTIME_STATE.onRun?.();
    await promise;
  });
});
