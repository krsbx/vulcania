import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import * as fsPromises from "node:fs/promises";
import { join } from "node:path";
import * as runtimeModule from "../../runtime.ts";
import { buildSea } from "./sea.ts";

describe("pack/sea/node/sea", () => {
  let writeSpy: ReturnType<typeof spyOn<typeof fsPromises, "writeFile">>;
  let execSpy: ReturnType<typeof spyOn<typeof runtimeModule, "execFileAsync">>;
  const originalPlatform = Object.getOwnPropertyDescriptor(
    process,
    "platform"
  );

  beforeEach(() => {
    writeSpy = spyOn(fsPromises, "writeFile").mockResolvedValue(undefined);
    execSpy = spyOn(runtimeModule, "execFileAsync").mockResolvedValue({
      stdout: "",
      stderr: "",
    } as never);
  });

  afterEach(() => {
    writeSpy.mockRestore();
    execSpy.mockRestore();
    if (originalPlatform) {
      Object.defineProperty(process, "platform", originalPlatform);
    }
  });

  it("writes sea-config.json, runs --build-sea, and skips codesign for non-darwin", async () => {
    Object.defineProperty(process, "platform", {
      value: "linux",
      configurable: true,
    });

    await buildSea({
      bundlePath: "/app/bundle.js",
      output: "/out/demo",
      executable: "/tmp/node",
      platform: "linux",
      dir: "/tmp/sea",
    });

    const configPath = join("/tmp/sea", "sea-config.json");
    expect(writeSpy).toHaveBeenCalledTimes(1);
    expect(writeSpy.mock.calls[0]?.[0]).toBe(configPath);
    expect(JSON.parse(writeSpy.mock.calls[0]?.[1] as string)).toEqual({
      main: "/app/bundle.js",
      mainFormat: "module",
      output: "/out/demo",
      executable: "/tmp/node",
      disableExperimentalSEAWarning: true,
      execArgv: ["--disable-warning=ExperimentalWarning"],
    });

    expect(execSpy).toHaveBeenCalledTimes(1);
    expect(execSpy).toHaveBeenCalledWith(process.execPath, [
      "--build-sea",
      configPath,
    ]);
  });

  it("ad-hoc signs darwin output when building on macOS", async () => {
    Object.defineProperty(process, "platform", {
      value: "darwin",
      configurable: true,
    });

    await buildSea({
      bundlePath: "/app/bundle.js",
      output: "/out/demo",
      executable: "/tmp/node",
      platform: "darwin",
      dir: "/tmp/sea",
    });

    expect(execSpy).toHaveBeenCalledTimes(2);
    expect(execSpy).toHaveBeenNthCalledWith(2, "codesign", [
      "--sign",
      "-",
      "/out/demo",
    ]);
  });
});
