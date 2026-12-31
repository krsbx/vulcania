import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import * as fsPromises from "node:fs/promises";
import { resolve } from "node:path";
import { Architecture, Library, Platform } from "../../enums.ts";
import * as runtimeModule from "../../runtime.ts";
import * as shared from "../shared.ts";
import type { MacPackOptions } from "../types.ts";
import { pack } from "./index.ts";
import * as metadata from "./metadata.ts";

function makeOptions(
  overrides: Partial<MacPackOptions> = {}
): MacPackOptions {
  return {
    entryPoint: "src/main.ts",
    outputDir: "/out",
    name: "demo",
    displayName: "Demo App",
    author: null,
    description: null,
    bundleId: "com.example.demo",
    version: "1.0.0",
    icon: "/assets/app.icns",
    platform: Platform.MacOS,
    architecture: Architecture.ARM64,
    ...overrides,
  };
}

describe("pack/packer/mac/index", () => {
  let runSpy: ReturnType<typeof spyOn<typeof shared, "runPackPipeline">>;
  let moveSpy: ReturnType<typeof spyOn<typeof shared, "moveBinary">>;
  let copyLibsSpy: ReturnType<typeof spyOn<typeof shared, "copyLibraries">>;
  let copyWorkersSpy: ReturnType<typeof spyOn<typeof shared, "copyWorkers">>;
  let rmSpy: ReturnType<typeof spyOn<typeof fsPromises, "rm">>;
  let mkdirSpy: ReturnType<typeof spyOn<typeof fsPromises, "mkdir">>;
  let copyFileSpy: ReturnType<typeof spyOn<typeof fsPromises, "copyFile">>;
  let writeMetaSpy: ReturnType<typeof spyOn<typeof metadata, "writeMetadata">>;
  let execSpy: ReturnType<typeof spyOn<typeof runtimeModule, "execFileAsync">>;
  const originalPlatform = Object.getOwnPropertyDescriptor(
    process,
    "platform"
  );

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
    mkdirSpy = spyOn(fsPromises, "mkdir").mockResolvedValue(undefined);
    copyFileSpy = spyOn(fsPromises, "copyFile").mockResolvedValue(undefined);
    writeMetaSpy = spyOn(metadata, "writeMetadata").mockResolvedValue(
      undefined
    );
    execSpy = spyOn(runtimeModule, "execFileAsync").mockResolvedValue({
      stdout: "",
      stderr: "",
    } as never);
  });

  afterEach(() => {
    runSpy.mockRestore();
    moveSpy.mockRestore();
    copyLibsSpy.mockRestore();
    copyWorkersSpy.mockRestore();
    rmSpy.mockRestore();
    mkdirSpy.mockRestore();
    copyFileSpy.mockRestore();
    writeMetaSpy.mockRestore();
    execSpy.mockRestore();
    if (originalPlatform) {
      Object.defineProperty(process, "platform", originalPlatform);
    }
  });

  it("rejects non-.icns icon files", async () => {
    await expect(pack(makeOptions({ icon: "/assets/app.png" }))).rejects.toThrow(
      "MacOS only supports .icns icon!"
    );
  });

  it("packages .app bundle, copies libs & workers, and signs on darwin", async () => {
    Object.defineProperty(process, "platform", {
      value: "darwin",
      configurable: true,
    });

    const opts = makeOptions({ libraryDir: "/libs" });
    await pack(opts);

    const packageDir = resolve("/out", "demo-darwin-arm64");
    const appDir = resolve(packageDir, "Demo App.app");
    const resourcesDir = resolve(appDir, "Contents/Resources");
    const binaryPath = resolve(appDir, "Contents/MacOS/demo");

    expect(rmSpy).toHaveBeenCalledWith(packageDir, {
      recursive: true,
      force: true,
    });
    expect(mkdirSpy).toHaveBeenCalledWith(resourcesDir, { recursive: true });
    expect(moveSpy).toHaveBeenCalledWith(resolve("/out", "demo"), binaryPath);
    expect(copyFileSpy).toHaveBeenCalledWith(
      "/assets/app.icns",
      resolve(resourcesDir, "app.icns")
    );
    expect(writeMetaSpy).toHaveBeenCalledWith({ ...opts, appDir });
    expect(copyLibsSpy).toHaveBeenCalledWith({
      libraryDir: "/libs",
      platform: Platform.MacOS,
      binaryPath,
      libraries: [Library.SDL3],
    });
    expect(copyWorkersSpy).toHaveBeenCalledWith({
      workersDir: resolve("/out", "workers"),
      platform: Platform.MacOS,
      binaryPath,
    });
    expect(execSpy).toHaveBeenCalledWith("codesign", [
      "--force",
      "--deep",
      "--sign",
      "-",
      appDir,
    ]);
  });

  it("skips copyLibraries when omitted and skips codesign on non-darwin hosts", async () => {
    Object.defineProperty(process, "platform", {
      value: "linux",
      configurable: true,
    });

    await pack(makeOptions({ libraryDir: undefined }));

    expect(copyLibsSpy).not.toHaveBeenCalled();
    expect(execSpy).not.toHaveBeenCalled();
  });
});
