import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import * as fsPromises from "node:fs/promises";
import { resolve } from "node:path";
import { NtExecutable, NtExecutableResource } from "resedit";
import { Architecture, Library, Platform } from "../../enums.ts";
import * as bundler from "../../bundler/index.ts";
import * as nodeSea from "../../sea/node/index.ts";
import * as seaModule from "../../sea/index.ts";
import * as shared from "../shared.ts";
import type { WindowsPackOptions } from "../types.ts";
import * as icons from "./icons.ts";
import { pack } from "./index.ts";
import * as metadata from "./metadata.ts";

function makeOptions(
  overrides: Partial<WindowsPackOptions> = {}
): WindowsPackOptions {
  return {
    entryPoint: "src/main.ts",
    outputDir: "/out",
    name: "demo",
    displayName: "Demo",
    author: null,
    description: null,
    icon: "app.ico",
    bundleId: "com.example.demo",
    version: "1.0.0",
    platform: Platform.Windows,
    architecture: Architecture.X64,
    ...overrides,
  };
}

describe("pack/packer/windows/index", () => {
  let runSpy: ReturnType<typeof spyOn<typeof shared, "runPackPipeline">>;
  let moveSpy: ReturnType<typeof spyOn<typeof shared, "moveBinary">>;
  let copyLibsSpy: ReturnType<typeof spyOn<typeof shared, "copyLibraries">>;
  let copyWorkersSpy: ReturnType<typeof spyOn<typeof shared, "copyWorkers">>;
  let rmSpy: ReturnType<typeof spyOn<typeof fsPromises, "rm">>;

  beforeEach(() => {
    runSpy = spyOn(shared, "runPackPipeline").mockImplementation(
      async (opts, fn) => {
        await fn(
          {
            bundlePath: "/out/bundle.js",
            outputDir: opts.outputDir,
            executableName: opts.name,
            platform: opts.platform,
            architecture: opts.architecture,
          },
          [Library.SDL3]
        );
      }
    );
    moveSpy = spyOn(shared, "moveBinary").mockResolvedValue(undefined);
    copyLibsSpy = spyOn(shared, "copyLibraries").mockResolvedValue(undefined);
    copyWorkersSpy = spyOn(shared, "copyWorkers").mockResolvedValue(undefined);
    rmSpy = spyOn(fsPromises, "rm").mockResolvedValue(undefined);
  });

  afterEach(() => {
    runSpy.mockRestore();
    moveSpy.mockRestore();
    copyLibsSpy.mockRestore();
    copyWorkersSpy.mockRestore();
    rmSpy.mockRestore();
  });

  it("packages Windows folder and forwards resolved metadata to runPackPipeline", async () => {
    const opts = makeOptions({ libraryDir: "/libs", console: true });
    await pack(opts);

    const packageDir = resolve("/out", "demo-win-x64");
    const binaryPath = resolve(packageDir, "demo.exe");

    expect(runSpy.mock.calls[0]?.[2]).toEqual({
      windows: metadata.resolveWindowsMetadata(opts),
    });
    expect(rmSpy).toHaveBeenCalledWith(packageDir, {
      recursive: true,
      force: true,
    });
    expect(moveSpy).toHaveBeenCalledWith(
      resolve("/out", "demo.exe"),
      binaryPath
    );
    expect(copyLibsSpy).toHaveBeenCalledWith({
      libraryDir: "/libs",
      platform: Platform.Windows,
      binaryPath,
      libraries: [Library.SDL3],
    });
    expect(copyWorkersSpy).toHaveBeenCalledWith({
      workersDir: resolve("/out", "workers"),
      platform: Platform.Windows,
      binaryPath,
    });
  });

  it("skips copyLibraries when libraryDir is omitted", async () => {
    await pack(makeOptions({ libraryDir: undefined }));
    expect(copyLibsSpy).not.toHaveBeenCalled();
  });

  it("patches subsystem, metadata, and icon when runtime is node", async () => {
    const fakeExe = {
      newHeader: { optionalHeader: { subsystem: 0 } },
      generate: (): Uint8Array => new Uint8Array([1, 2, 3]),
    };
    const fakeRes = {
      outputResource: (): void => {},
    };

    const readSpy = spyOn(fsPromises, "readFile").mockImplementation(
      (async (_path: unknown, encoding?: unknown) =>
        encoding === "utf8" ? "" : Buffer.from("exe")) as never
    );
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const writeSpy = spyOn(fsPromises, "writeFile").mockResolvedValue(
      undefined
    );
    const mkdirSpy = spyOn(fsPromises, "mkdir").mockResolvedValue(undefined);
    const copyFileSpy = spyOn(fsPromises, "copyFile").mockResolvedValue(
      undefined
    );
    const chmodSpy = spyOn(fsPromises, "chmod").mockResolvedValue(undefined);
    const bundleSpy = spyOn(bundler, "bundle").mockResolvedValue(undefined);
    const seaSpy = spyOn(seaModule, "sea").mockResolvedValue(undefined);
    const nodeSeaSpy = spyOn(nodeSea, "sea").mockResolvedValue(undefined);
    const exeFromSpy = spyOn(NtExecutable, "from").mockReturnValue(
      fakeExe as never
    );
    const resFromSpy = spyOn(NtExecutableResource, "from").mockReturnValue(
      fakeRes as never
    );
    const patchExeSpy = spyOn(metadata, "patchExe").mockResolvedValue(
      undefined
    );
    const patchIconSpy = spyOn(icons, "patchIcon").mockResolvedValue(undefined);

    // Override runtime and sea modules for a fresh import of index.ts
    const { mock } = await import("bun:test");
    const realRuntime = {
      ...(await import("../../../../../shared/runtime.ts")),
    };
    const realSea = { ...(await import("../../sea/index.ts")) };
    mock.module("../../../../../shared/runtime.ts", () => ({
      ...realRuntime,
      runtime: "node",
    }));
    mock.module("../../sea/index.ts", () => ({
      sea: async (): Promise<void> => undefined,
    }));

    try {
      const specifier = "./index.ts?runtime=node";
      const nodeWindows = (await import(specifier)) as typeof import("./index.ts");

      await nodeWindows.pack(makeOptions({ console: false, icon: "app.ico" }));
      expect(fakeExe.newHeader.optionalHeader.subsystem).toBe(2);
      expect(patchExeSpy).toHaveBeenCalledTimes(1);
      expect(patchIconSpy).toHaveBeenCalledTimes(1);
      expect(writeSpy).toHaveBeenCalledWith(
        resolve("/out", "demo.exe"),
        Buffer.from([1, 2, 3])
      );

      await nodeWindows.pack(makeOptions({ console: true }));
      expect(fakeExe.newHeader.optionalHeader.subsystem).toBe(3);
    } finally {
      mock.module("../../../../../shared/runtime.ts", () => realRuntime);
      mock.module("../../sea/index.ts", () => realSea);
      readSpy.mockRestore();
      logSpy.mockRestore();
      writeSpy.mockRestore();
      mkdirSpy.mockRestore();
      copyFileSpy.mockRestore();
      chmodSpy.mockRestore();
      bundleSpy.mockRestore();
      seaSpy.mockRestore();
      nodeSeaSpy.mockRestore();
      exeFromSpy.mockRestore();
      resFromSpy.mockRestore();
      patchExeSpy.mockRestore();
      patchIconSpy.mockRestore();
    }
  });
});
