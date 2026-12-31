import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import * as tsdownExe from "@tsdown/exe";
import * as fsPromises from "node:fs/promises";
import { Architecture, Platform } from "../../enums.ts";
import { sea } from "./index.ts";
import * as pathHelper from "./path.ts";
import * as seaHelper from "./sea.ts";
import * as stripHelper from "./strip.ts";

describe("pack/sea/node/index", () => {
  let mkdtempSpy: ReturnType<typeof spyOn<typeof fsPromises, "mkdtemp">>;
  let rmSpy: ReturnType<typeof spyOn<typeof fsPromises, "rm">>;
  let resolveNodeSpy: ReturnType<
    typeof spyOn<typeof tsdownExe, "resolveNodeBinary">
  >;
  let preferTarSpy: ReturnType<typeof spyOn<typeof pathHelper, "preferWindowsTar">>;
  let stripSpy: ReturnType<typeof spyOn<typeof stripHelper, "stripNodeBinary">>;
  let buildSeaSpy: ReturnType<typeof spyOn<typeof seaHelper, "buildSea">>;
  let restoreCalled: number;

  beforeEach(() => {
    restoreCalled = 0;
    mkdtempSpy = spyOn(fsPromises, "mkdtemp").mockResolvedValue("/tmp/vulcania-1");
    rmSpy = spyOn(fsPromises, "rm").mockResolvedValue(undefined);
    resolveNodeSpy = spyOn(tsdownExe, "resolveNodeBinary").mockResolvedValue(
      "/cache/node"
    );
    preferTarSpy = spyOn(pathHelper, "preferWindowsTar").mockReturnValue(() => {
      restoreCalled += 1;
    });
    stripSpy = spyOn(stripHelper, "stripNodeBinary").mockResolvedValue(
      "/tmp/vulcania-1/node"
    );
    buildSeaSpy = spyOn(seaHelper, "buildSea").mockResolvedValue(undefined);
  });

  afterEach(() => {
    mkdtempSpy.mockRestore();
    rmSpy.mockRestore();
    resolveNodeSpy.mockRestore();
    preferTarSpy.mockRestore();
    stripSpy.mockRestore();
    buildSeaSpy.mockRestore();
  });

  it("downloads, strips, builds SEA, restores PATH, and cleans up temp dir", async () => {
    await sea({
      bundlePath: "/out/bundle.js",
      outputDir: "/out",
      executableName: "demo",
      platform: Platform.Linux,
      architecture: Architecture.X64,
    });

    expect(mkdtempSpy).toHaveBeenCalledTimes(1);
    expect(preferTarSpy).toHaveBeenCalledTimes(1);
    expect(resolveNodeSpy).toHaveBeenCalledWith(
      {
        platform: "linux",
        arch: "x64",
        nodeVersion: process.versions.node,
      },
      {}
    );
    expect(restoreCalled).toBe(1);
    expect(stripSpy).toHaveBeenCalledWith(
      "/cache/node",
      "linux",
      "/tmp/vulcania-1"
    );
    expect(buildSeaSpy).toHaveBeenCalledWith({
      bundlePath: "/out/bundle.js",
      output: "/out/demo",
      executable: "/tmp/vulcania-1/node",
      platform: "linux",
      dir: "/tmp/vulcania-1",
    });
    expect(rmSpy).toHaveBeenCalledWith("/tmp/vulcania-1", {
      recursive: true,
      force: true,
    });
  });

  it("still restores PATH and removes temp dir when resolveNodeBinary fails", async () => {
    resolveNodeSpy.mockRejectedValue(new Error("download failed"));

    await expect(
      sea({
        bundlePath: "/out/bundle.js",
        outputDir: "/out",
        executableName: "demo",
        platform: Platform.Linux,
        architecture: Architecture.X64,
      })
    ).rejects.toThrow("download failed");

    expect(restoreCalled).toBe(1);
    expect(rmSpy).toHaveBeenCalledWith("/tmp/vulcania-1", {
      recursive: true,
      force: true,
    });
  });
});
