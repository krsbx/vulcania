import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { Architecture, Platform } from "../enums.ts";
import { pack } from "./index.ts";
import * as linuxPacker from "./linux/index.ts";
import * as macPacker from "./mac/index.ts";
import type { PackOptions } from "./types.ts";
import * as windowsPacker from "./windows/index.ts";

function baseOptions(platform: Platform): PackOptions {
  return {
    entryPoint: "src/main.ts",
    outputDir: "/out",
    name: "demo",
    displayName: "Demo",
    author: null,
    description: null,
    bundleId: "com.example.demo",
    version: "1.0.0",
    icon: "app.png",
    platform,
    architecture: Architecture.X64,
  } as PackOptions;
}

describe("pack/packer/index", () => {
  let winSpy: ReturnType<typeof spyOn<typeof windowsPacker, "pack">>;
  let linuxSpy: ReturnType<typeof spyOn<typeof linuxPacker, "pack">>;
  let macSpy: ReturnType<typeof spyOn<typeof macPacker, "pack">>;

  beforeEach(() => {
    winSpy = spyOn(windowsPacker, "pack").mockResolvedValue(undefined);
    linuxSpy = spyOn(linuxPacker, "pack").mockResolvedValue(undefined);
    macSpy = spyOn(macPacker, "pack").mockResolvedValue(undefined);
  });

  afterEach(() => {
    winSpy.mockRestore();
    linuxSpy.mockRestore();
    macSpy.mockRestore();
  });

  it("dispatches to the matching platform packer", async () => {
    const winOpts = baseOptions(Platform.Windows);
    const linuxOpts = baseOptions(Platform.Linux);
    const macOpts = baseOptions(Platform.MacOS);

    await pack(winOpts);
    await pack(linuxOpts);
    await pack(macOpts);

    expect(winSpy).toHaveBeenCalledWith(winOpts);
    expect(linuxSpy).toHaveBeenCalledWith(linuxOpts);
    expect(macSpy).toHaveBeenCalledWith(macOpts);
  });
});
