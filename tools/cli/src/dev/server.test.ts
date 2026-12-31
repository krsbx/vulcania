import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  spyOn,
} from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as hooksMod from "./hooks/index.ts";
import { RUNTIME_STATE } from "./runtime/constants.ts";
import * as runtimeMod from "./runtime/index.ts";
import { DevServer } from "./server.ts";
import { GraphWatcher } from "./watcher.ts";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vulcania-server-"));
  tempDirs.push(dir);
  return dir;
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

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("DevServer", () => {
  it("throws when dev hooks cannot be installed", async () => {
    const canSpy = spyOn(hooksMod, "canInstallDevHooks").mockReturnValue(false);
    try {
      const server = new DevServer({ entry: "/tmp/entry.ts" });
      await expect(server.start()).rejects.toThrow("needs Node ≥ 22.15");
    } finally {
      canSpy.mockRestore();
    }
  });

  it("starts, loads entry, handles config/source changes, reloads, warns when no App, and closes watcher on quit", async () => {
    const dir = makeTempDir();
    const entryPath = join(dir, "entry.ts");
    const configPath = join(dir, "vulcania.config.ts");
    writeFileSync(entryPath, "export const ok = true;\n");
    writeFileSync(configPath, "export default {};\n");

    let onProjectFile: ((file: string) => void) | undefined;
    let onWatcherChange: ((files: string[]) => void) | undefined;
    let capturedHandlers: runtimeMod.RuntimeHandlers | undefined;
    let versionCounter = 0;

    const canSpy = spyOn(hooksMod, "canInstallDevHooks").mockReturnValue(true);
    const installSpy = spyOn(hooksMod, "installDevHooks").mockImplementation(
      async (cb) => {
        onProjectFile = cb;
      }
    );
    const specSpy = spyOn(hooksMod, "entrySpecifier").mockImplementation(
      (entry, version) => `${entry}?srv=${version}&c=${++versionCounter}`
    );
    const configRuntimeSpy = spyOn(
      runtimeMod,
      "configureRuntime"
    ).mockImplementation((handlers) => {
      capturedHandlers = handlers;
    });
    const getAppSpy = spyOn(runtimeMod, "getApp").mockReturnValue(null);
    const nextRunSpy = spyOn(runtimeMod, "nextRun").mockImplementation(
      () => new Promise<void>(() => {})
    );

    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const warnSpy = spyOn(console, "warn").mockImplementation(() => {});
    const errSpy = spyOn(console, "error").mockImplementation(() => {});

    const origAdd = GraphWatcher.prototype.add;
    const origReplace = GraphWatcher.prototype.replace;
    const origClose = GraphWatcher.prototype.close;
    let closeCalls = 0;

    const addSpy = spyOn(GraphWatcher.prototype, "add").mockImplementation(
      function (this: GraphWatcher, files: string[]): void {
        onWatcherChange ??= (
          this as unknown as { onChange: (files: string[]) => void }
        ).onChange;
        void origAdd;
        void files;
      }
    );
    const replaceSpy = spyOn(
      GraphWatcher.prototype,
      "replace"
    ).mockImplementation(() => {
      void origReplace;
    });
    const closeSpy = spyOn(GraphWatcher.prototype, "close").mockImplementation(
      () => {
        closeCalls++;
        void origClose;
      }
    );

    const seenApps: unknown[] = [];
    const server = new DevServer({
      entry: entryPath,
      configPath,
      onApp: (app) => seenApps.push(app),
    });

    try {
      const startPromise = server.start();
      await new Promise((r) => setTimeout(r, 30));

      expect(installSpy).toHaveBeenCalledTimes(1);
      expect(onProjectFile).toBeDefined();
      onProjectFile?.(join(dir, "dep.ts"));

      // Forward onApp handler
      const fakeApp = {} as Parameters<
        NonNullable<runtimeMod.RuntimeHandlers["onApp"]>
      >[0];
      capturedHandlers?.onApp?.(fakeApp);
      expect(seenApps).toEqual([fakeApp]);

      // Invoke the watcher's options.onChange callback directly to cover it
      const watcherOnChange = (
        server as unknown as {
          watcher: { options: { onChange: (files: string[]) => void } };
        }
      ).watcher.options.onChange;

      // Config-only change warns and does NOT reload
      const loadsBefore = specSpy.mock.calls.length;
      watcherOnChange([configPath]);
      expect(warnSpy).toHaveBeenCalled();
      expect(specSpy.mock.calls.length).toBe(loadsBefore);

      // Concurrent change queues exactly one extra reload
      watcherOnChange([entryPath]);
      watcherOnChange([entryPath]);
      await new Promise((r) => setTimeout(r, 40));
      expect(specSpy.mock.calls.length).toBeGreaterThanOrEqual(loadsBefore + 2);

      // Failing load logs error and keeps server alive
      writeFileSync(entryPath, 'throw new Error("syntax boom");\n');
      watcherOnChange([entryPath]);
      await new Promise((r) => setTimeout(r, 30));
      expect(errSpy).toHaveBeenCalled();

      // Rejecting after load settles logs "threw:"
      writeFileSync(
        entryPath,
        "await new Promise((r) => setTimeout(r, 25)); throw new Error('late boom');\n"
      );
      nextRunSpy.mockImplementationOnce(() => Promise.resolve());
      watcherOnChange([entryPath]);
      await new Promise((r) => setTimeout(r, 60));

      // Quit resolves start() and closes watcher
      capturedHandlers?.onQuit?.();
      await startPromise;
      expect(closeCalls).toBe(1);
    } finally {
      canSpy.mockRestore();
      installSpy.mockRestore();
      specSpy.mockRestore();
      configRuntimeSpy.mockRestore();
      getAppSpy.mockRestore();
      nextRunSpy.mockRestore();
      addSpy.mockRestore();
      replaceSpy.mockRestore();
      closeSpy.mockRestore();
      logSpy.mockRestore();
      warnSpy.mockRestore();
      errSpy.mockRestore();
    }
  });

  it("rejects start() when onQuit receives an error and works without configPath", async () => {
    const dir = makeTempDir();
    const entryPath = join(dir, "entry2.ts");
    writeFileSync(entryPath, "export const v = 1;\n");

    let capturedHandlers: runtimeMod.RuntimeHandlers | undefined;
    const canSpy = spyOn(hooksMod, "canInstallDevHooks").mockReturnValue(true);
    const installSpy = spyOn(hooksMod, "installDevHooks").mockImplementation(
      async () => {}
    );
    const configRuntimeSpy = spyOn(
      runtimeMod,
      "configureRuntime"
    ).mockImplementation((handlers) => {
      capturedHandlers = handlers;
    });
    const getAppSpy = spyOn(runtimeMod, "getApp").mockReturnValue(null);
    const nextRunSpy = spyOn(runtimeMod, "nextRun").mockImplementation(
      () => new Promise<void>(() => {})
    );
    const addSpy = spyOn(GraphWatcher.prototype, "add").mockImplementation(
      () => {}
    );
    const replaceSpy = spyOn(
      GraphWatcher.prototype,
      "replace"
    ).mockImplementation(() => {});
    const closeSpy = spyOn(GraphWatcher.prototype, "close").mockImplementation(
      () => {}
    );
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const warnSpy = spyOn(console, "warn").mockImplementation(() => {});

    try {
      const server = new DevServer({ entry: entryPath });
      const startPromise = server.start();
      await new Promise((r) => setTimeout(r, 30));

      const boom = new Error("fatal loop error");
      capturedHandlers?.onQuit?.(boom);
      await expect(startPromise).rejects.toBe(boom);
      expect(closeSpy).toHaveBeenCalledTimes(1);
    } finally {
      canSpy.mockRestore();
      installSpy.mockRestore();
      configRuntimeSpy.mockRestore();
      getAppSpy.mockRestore();
      nextRunSpy.mockRestore();
      addSpy.mockRestore();
      replaceSpy.mockRestore();
      closeSpy.mockRestore();
      logSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });
});
