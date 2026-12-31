import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import * as fsPromises from "node:fs/promises";
import { join } from "node:path";
import * as runtimeModule from "../../runtime.ts";
import { stripNodeBinary } from "./strip.ts";

describe("pack/sea/node/strip", () => {
  let copySpy: ReturnType<typeof spyOn<typeof fsPromises, "copyFile">>;
  let chmodSpy: ReturnType<typeof spyOn<typeof fsPromises, "chmod">>;
  let execSpy: ReturnType<typeof spyOn<typeof runtimeModule, "execFileAsync">>;
  let warnSpy: ReturnType<typeof spyOn<typeof console, "warn">>;
  const originalPlatform = Object.getOwnPropertyDescriptor(
    process,
    "platform"
  );

  beforeEach(() => {
    copySpy = spyOn(fsPromises, "copyFile").mockResolvedValue(undefined);
    chmodSpy = spyOn(fsPromises, "chmod").mockResolvedValue(undefined);
    execSpy = spyOn(runtimeModule, "execFileAsync").mockResolvedValue({
      stdout: "",
      stderr: "",
    } as never);
    warnSpy = spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    copySpy.mockRestore();
    chmodSpy.mockRestore();
    execSpy.mockRestore();
    warnSpy.mockRestore();
    if (originalPlatform) {
      Object.defineProperty(process, "platform", originalPlatform);
    }
  });

  it("returns source untouched on win", async () => {
    const result = await stripNodeBinary("/cache/node.exe", "win", "/tmp/dir");
    expect(result).toBe("/cache/node.exe");
    expect(copySpy).not.toHaveBeenCalled();
  });

  it("removes signature and strips macOS binary on darwin host", async () => {
    Object.defineProperty(process, "platform", {
      value: "darwin",
      configurable: true,
    });

    const copy = join("/tmp/dir", "node");
    const result = await stripNodeBinary("/cache/node", "darwin", "/tmp/dir");

    expect(result).toBe(copy);
    expect(copySpy).toHaveBeenCalledWith("/cache/node", copy);
    expect(chmodSpy).toHaveBeenCalledWith(copy, 0o755);
    expect(execSpy).toHaveBeenNthCalledWith(1, "codesign", [
      "--remove-signature",
      copy,
    ]);
    expect(execSpy).toHaveBeenNthCalledWith(2, "strip", ["-x", copy]);
  });

  it("warns and falls back to source when stripping macOS binary on non-darwin host", async () => {
    Object.defineProperty(process, "platform", {
      value: "linux",
      configurable: true,
    });

    const result = await stripNodeBinary("/cache/node", "darwin", "/tmp/dir");
    expect(result).toBe("/cache/node");
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toContain("needs a macOS host");
  });

  it("uses strip on linux host and llvm-strip on non-linux host for linux target", async () => {
    const copy = join("/tmp/dir", "node");

    Object.defineProperty(process, "platform", {
      value: "linux",
      configurable: true,
    });
    expect(await stripNodeBinary("/cache/node", "linux", "/tmp/dir")).toBe(copy);
    expect(execSpy).toHaveBeenLastCalledWith("strip", [
      "--strip-unneeded",
      copy,
    ]);

    Object.defineProperty(process, "platform", {
      value: "darwin",
      configurable: true,
    });
    expect(await stripNodeBinary("/cache/node", "linux", "/tmp/dir")).toBe(copy);
    expect(execSpy).toHaveBeenLastCalledWith("llvm-strip", [
      "--strip-unneeded",
      copy,
    ]);
  });

  it("handles non-Error throw values in warning fallback", async () => {
    Object.defineProperty(process, "platform", {
      value: "linux",
      configurable: true,
    });
    execSpy.mockRejectedValue("tool missing");

    const result = await stripNodeBinary("/cache/node", "linux", "/tmp/dir");
    expect(result).toBe("/cache/node");
    expect(warnSpy.mock.calls[0]?.[0]).toContain("tool missing");
  });
});
