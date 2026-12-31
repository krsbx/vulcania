import { describe, expect, it } from "bun:test";
import { Architecture, Platform } from "../enums.ts";
import type { SeaOptions } from "../types.ts";
import { resolveBunSeaTarget, resolveNodeSeaPlatform } from "./resolver.ts";

function makeOptions(
  platform: Platform,
  architecture?: Architecture | null
): SeaOptions {
  return {
    bundlePath: "dist/app.js",
    executableName: "app",
    platform,
    architecture,
  };
}

describe("resolveBunSeaTarget", () => {
  it("maps each platform with explicit architectures", () => {
    expect(resolveBunSeaTarget(makeOptions(Platform.Windows, Architecture.X64))).toBe(
      "bun-windows-x64"
    );
    expect(
      resolveBunSeaTarget(makeOptions(Platform.Windows, Architecture.ARM64))
    ).toBe("bun-windows-arm64");
    expect(resolveBunSeaTarget(makeOptions(Platform.Linux, Architecture.X64))).toBe(
      "bun-linux-x64"
    );
    expect(
      resolveBunSeaTarget(makeOptions(Platform.Linux, Architecture.ARM64))
    ).toBe("bun-linux-arm64");
    expect(resolveBunSeaTarget(makeOptions(Platform.MacOS, Architecture.X64))).toBe(
      "bun-darwin-x64"
    );
    expect(
      resolveBunSeaTarget(makeOptions(Platform.MacOS, Architecture.ARM64))
    ).toBe("bun-darwin-arm64");
  });
});

describe("resolveNodeSeaPlatform", () => {
  it("maps each Platform to ExePlatform", () => {
    expect(resolveNodeSeaPlatform(Platform.Windows)).toBe("win");
    expect(resolveNodeSeaPlatform(Platform.Linux)).toBe("linux");
    expect(resolveNodeSeaPlatform(Platform.MacOS)).toBe("darwin");
  });
});
