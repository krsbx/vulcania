import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import * as fsPromises from "node:fs/promises";
import { resolve } from "node:path";
import { Architecture, Library, Platform } from "../../enums.ts";
import * as shared from "../shared.ts";
import type { LinuxPackOptions } from "../types.ts";
import { pack } from "./index.ts";
import * as metadata from "./metadata.ts";
import * as scripts from "./scripts.ts";

function makeOptions(
  overrides: Partial<LinuxPackOptions> = {}
): LinuxPackOptions {
  return {
    entryPoint: "src/main.ts",
    outputDir: "/out",
    name: "demo",
    displayName: "Demo App",
    author: null,
    description: null,
    bundleId: "com.example.demo",
    version: "1.0.0",
    icon: "/assets/app.png",
    platform: Platform.Linux,
    architecture: Architecture.X64,
    ...overrides,
  };
}

describe("pack/packer/linux/index", () => {
  let runSpy: ReturnType<typeof spyOn<typeof shared, "runPackPipeline">>;
  let moveSpy: ReturnType<typeof spyOn<typeof shared, "moveBinary">>;
  let copyLibsSpy: ReturnType<typeof spyOn<typeof shared, "copyLibraries">>;
  let copyWorkersSpy: ReturnType<typeof spyOn<typeof shared, "copyWorkers">>;
  let rmSpy: ReturnType<typeof spyOn<typeof fsPromises, "rm">>;
  let copyFileSpy: ReturnType<typeof spyOn<typeof fsPromises, "copyFile">>;
  let writeDesktopSpy: ReturnType<typeof spyOn<typeof metadata, "writeDesktop">>;
  let writeScriptsSpy: ReturnType<typeof spyOn<typeof scripts, "writeScripts">>;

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
    copyFileSpy = spyOn(fsPromises, "copyFile").mockResolvedValue(undefined);
    writeDesktopSpy = spyOn(metadata, "writeDesktop").mockResolvedValue(
      undefined
    );
    writeScriptsSpy = spyOn(scripts, "writeScripts").mockResolvedValue(
      undefined
    );
  });

  afterEach(() => {
    runSpy.mockRestore();
    moveSpy.mockRestore();
    copyLibsSpy.mockRestore();
    copyWorkersSpy.mockRestore();
    rmSpy.mockRestore();
    copyFileSpy.mockRestore();
    writeDesktopSpy.mockRestore();
    writeScriptsSpy.mockRestore();
  });

  it("rejects unsupported icon extensions and unsafe name/bundleId", async () => {
    await expect(pack(makeOptions({ icon: "app.icns" }))).rejects.toThrow(
      "Linux only supports .png or .svg icon!"
    );
    await expect(pack(makeOptions({ name: "bad name!" }))).rejects.toThrow(
      "Linux name may only contain"
    );
    await expect(pack(makeOptions({ bundleId: "bad/id" }))).rejects.toThrow(
      "Linux bundleId may only contain"
    );
  });

  it("packages binary, icon, desktop entry, scripts, libraries, and workers", async () => {
    const opts = makeOptions({ libraryDir: "/libs", icon: "/assets/app.SVG" });
    await pack(opts);

    const packageDir = resolve("/out", "demo-linux-x64");
    const binaryPath = resolve(packageDir, "demo");

    expect(rmSpy).toHaveBeenCalledWith(packageDir, {
      recursive: true,
      force: true,
    });
    expect(moveSpy).toHaveBeenCalledWith(resolve("/out", "demo"), binaryPath);
    expect(copyFileSpy).toHaveBeenCalledWith(
      "/assets/app.SVG",
      resolve(packageDir, "com.example.demo.svg")
    );
    expect(writeDesktopSpy).toHaveBeenCalledWith({ ...opts, packageDir });
    expect(writeScriptsSpy).toHaveBeenCalledWith({
      packageDir,
      name: "demo",
      bundleId: "com.example.demo",
      displayName: "Demo App",
      iconExt: ".svg",
    });
    expect(copyLibsSpy).toHaveBeenCalledWith({
      libraryDir: "/libs",
      platform: Platform.Linux,
      binaryPath,
      libraries: [Library.SDL3],
    });
    expect(copyWorkersSpy).toHaveBeenCalledWith({
      workersDir: resolve("/out", "workers"),
      platform: Platform.Linux,
      binaryPath,
    });
  });

  it("skips copyLibraries when libraryDir is omitted", async () => {
    await pack(makeOptions({ libraryDir: undefined }));
    expect(copyLibsSpy).not.toHaveBeenCalled();
  });
});
