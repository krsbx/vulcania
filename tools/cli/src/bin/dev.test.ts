import type { App } from "@vulcania/app";
import type { InspectHandle } from "@vulcania/devtools";
import { describe, expect, it, spyOn } from "bun:test";
import * as configMod from "../config/index.ts";
import * as injectMod from "../dev/inject.ts";
import * as inspectMod from "../dev/inspect.ts";
import * as serverMod from "../dev/server.ts";
import type { VulcaniaConfig } from "../types.ts";
import { devCommand } from "./dev.ts";

function makeConfig(overrides: Partial<VulcaniaConfig> = {}): VulcaniaConfig {
  return {
    name: "app",
    displayName: "App",
    author: "Author",
    description: "Desc",
    version: "1.0.0",
    bundleId: "dev.vulcania.app",
    entry: "src/index.ts",
    library: "libs",
    platform: {},
    ...overrides,
  };
}

describe("devCommand", () => {
  it("throws when no config is found", async () => {
    const loadSpy = spyOn(configMod, "loadConfig").mockResolvedValue(null);
    try {
      await expect(devCommand.run({})).rejects.toThrow(
        "No vulcania.config.* found."
      );
    } finally {
      loadSpy.mockRestore();
    }
  });

  it("starts DevServer, launches inspector when enabled, and closes inspector on exit", async () => {
    const config = makeConfig({
      inspect: { port: 7070, frameIntervalMs: 50, treeIntervalMs: 100 },
    });
    const loadSpy = spyOn(configMod, "loadConfig").mockResolvedValue({
      config,
      path: "/project/vulcania.config.ts",
    });
    const injectSpy = spyOn(injectMod, "injectVulcania").mockImplementation(
      () => {}
    );
    const closeSpy = spyOn(
      { close: async (): Promise<void> => {} },
      "close"
    ).mockResolvedValue(undefined);
    const fakeHandle = {
      port: 7070,
      ready: Promise.resolve(7070),
      close: closeSpy,
    } as InspectHandle;
    const inspectSpy = spyOn(inspectMod, "inspectVulcania").mockReturnValue(
      fakeHandle
    );
    const logSpy = spyOn(console, "log").mockImplementation(() => {});

    let capturedOnApp: ((app: App) => void) | undefined;
    const startSpy = spyOn(
      serverMod.DevServer.prototype,
      "start"
    ).mockImplementation(async function (this: serverMod.DevServer) {
      capturedOnApp = (
        this as unknown as { options: { onApp?: (app: App) => void } }
      ).options.onApp;
      capturedOnApp?.({} as App);
    });

    const exitSpy = spyOn(process, "exit").mockImplementation(
      (() => {}) as unknown as typeof process.exit
    );
    const timeoutSpy = spyOn(globalThis, "setTimeout").mockImplementation(((
      fn: () => void
    ) => {
      fn();
      return { unref: (): void => {} };
    }) as unknown as typeof setTimeout);

    try {
      await devCommand.run({ entry: "custom.ts", port: 8080 });
      expect(injectSpy).toHaveBeenCalledWith(
        "/project/vulcania.config.ts",
        config
      );
      expect(inspectSpy).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          port: 8080,
          frameIntervalMs: 50,
          treeIntervalMs: 100,
        })
      );
      expect(logSpy).toHaveBeenCalledWith(
        "[Vulcania CLI] Inspector on http://127.0.0.1:7070"
      );
      expect(closeSpy).toHaveBeenCalledTimes(1);
      expect(exitSpy).toHaveBeenCalledTimes(1);
    } finally {
      loadSpy.mockRestore();
      injectSpy.mockRestore();
      inspectSpy.mockRestore();
      startSpy.mockRestore();
      logSpy.mockRestore();
      exitSpy.mockRestore();
      timeoutSpy.mockRestore();
    }
  });

  it("skips inspector when inspect is disabled", async () => {
    const config = makeConfig({ inspect: false });
    const loadSpy = spyOn(configMod, "loadConfig").mockResolvedValue({
      config,
      path: "/project/vulcania.config.ts",
    });
    const injectSpy = spyOn(injectMod, "injectVulcania").mockImplementation(
      () => {}
    );
    const inspectSpy = spyOn(inspectMod, "inspectVulcania");
    const startSpy = spyOn(
      serverMod.DevServer.prototype,
      "start"
    ).mockImplementation(async function (this: serverMod.DevServer) {
      const onApp = (
        this as unknown as { options: { onApp?: (app: App) => void } }
      ).options.onApp;
      onApp?.({} as App);
    });

    try {
      await devCommand.run({});
      expect(inspectSpy).not.toHaveBeenCalled();
    } finally {
      loadSpy.mockRestore();
      injectSpy.mockRestore();
      inspectSpy.mockRestore();
      startSpy.mockRestore();
    }
  });
});
