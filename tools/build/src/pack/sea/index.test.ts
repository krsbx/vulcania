import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import { Architecture, Platform } from "../enums.ts";
import type { SeaOptions } from "../types.ts";
import * as bunSea from "./bun.ts";
import { sea } from "./index.ts";
import * as nodeSea from "./node/index.ts";

describe("pack/sea/index", () => {
  afterEach(() => {
    spyOn(bunSea, "sea").mockRestore();
    spyOn(nodeSea, "sea").mockRestore();
  });

  it("dispatches to bun backend when running under bun", async () => {
    const bunSpy = spyOn(bunSea, "sea").mockResolvedValue(undefined);
    const options: SeaOptions = {
      bundlePath: "/tmp/bundle.js",
      outputDir: "/out",
      executableName: "app",
      platform: Platform.MacOS,
      architecture: Architecture.ARM64,
    };

    await sea(options);
    expect(bunSpy).toHaveBeenCalledWith(options);

    bunSpy.mockRestore();
  });

  it("dispatches to node backend when runtime is node", async () => {
    const nodeSpy = spyOn(nodeSea, "sea").mockResolvedValue(undefined);
    const realRuntime = {
      ...(await import("../../../../shared/runtime.ts")),
    };
    mock.module("../../../../shared/runtime.ts", () => ({
      ...realRuntime,
      runtime: "node",
    }));

    try {
      const specifier = "./index.ts?runtime=node";
      const fresh = (await import(specifier)) as typeof import("./index.ts");
      const options: SeaOptions = {
        bundlePath: "/tmp/bundle.js",
        outputDir: "/out",
        executableName: "app",
        platform: Platform.Linux,
        architecture: Architecture.X64,
      };

      await fresh.sea(options);
      expect(nodeSpy).toHaveBeenCalledWith(options);
    } finally {
      mock.module("../../../../shared/runtime.ts", () => realRuntime);
      nodeSpy.mockRestore();
    }
  });
});
