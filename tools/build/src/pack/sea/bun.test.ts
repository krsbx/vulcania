import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { Architecture, Platform } from "../enums.ts";
import type { WindowsSeaMetadata } from "../types.ts";
import { sea } from "./bun.ts";

describe("pack/sea/bun", () => {
  let buildSpy: ReturnType<typeof spyOn<typeof Bun, "build">>;
  let warnSpy: ReturnType<typeof spyOn<typeof console, "warn">>;
  const originalPlatform = Object.getOwnPropertyDescriptor(
    process,
    "platform"
  );

  beforeEach(() => {
    buildSpy = spyOn(Bun, "build").mockResolvedValue({
      success: true,
      outputs: [],
      logs: [],
    } as never);
    warnSpy = spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    buildSpy.mockRestore();
    warnSpy.mockRestore();
    if (originalPlatform) {
      Object.defineProperty(process, "platform", originalPlatform);
    }
  });

  it("compiles a standalone Bun executable without windows metadata", async () => {
    await sea({
      bundlePath: "/tmp/bundle.js",
      outputDir: "/out",
      executableName: "demo",
      platform: Platform.MacOS,
      architecture: Architecture.ARM64,
    });

    expect(buildSpy).toHaveBeenCalledTimes(1);
    expect(buildSpy.mock.calls[0]?.[0] as unknown).toEqual({
      entrypoints: ["/tmp/bundle.js"],
      compile: {
        target: "bun-darwin-arm64",
        outfile: "/out/demo",
        trim: true,
      },
    });
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("warns and keeps only hideConsole when cross-compiling Windows on non-win32", async () => {
    Object.defineProperty(process, "platform", {
      value: "darwin",
      configurable: true,
    });

    const windows: WindowsSeaMetadata = {
      hideConsole: true,
      icon: "app.ico",
      title: "Demo",
      publisher: "Acme",
      version: "1.0.0",
      description: "Desc",
      copyright: "Copyright",
    };

    await sea({
      bundlePath: "/tmp/bundle.js",
      outputDir: "/out",
      executableName: "demo",
      platform: Platform.Windows,
      architecture: Architecture.X64,
      windows,
    });

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(buildSpy.mock.calls[0]?.[0] as unknown).toEqual({
      entrypoints: ["/tmp/bundle.js"],
      compile: {
        target: "bun-windows-x64",
        outfile: "/out/demo.exe",
        trim: true,
        windows: { hideConsole: true },
      },
    });
  });

  it("passes full windows metadata on win32 hosts", async () => {
    Object.defineProperty(process, "platform", {
      value: "win32",
      configurable: true,
    });

    const windows: WindowsSeaMetadata = {
      hideConsole: false,
      icon: "app.ico",
      title: "Demo",
      publisher: "Acme",
      version: "2.0.0",
      description: "Desc",
      copyright: "Copyright",
    };

    await sea({
      bundlePath: "/tmp/bundle.js",
      outputDir: "/out",
      executableName: "demo",
      platform: Platform.Windows,
      architecture: Architecture.X64,
      windows,
    });

    expect(warnSpy).not.toHaveBeenCalled();
    expect(buildSpy.mock.calls[0]?.[0] as unknown).toEqual({
      entrypoints: ["/tmp/bundle.js"],
      compile: {
        target: "bun-windows-x64",
        outfile: "/out/demo.exe",
        trim: true,
        windows,
      },
    });
  });
});
