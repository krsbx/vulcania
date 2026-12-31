import { Architecture, Platform } from "@vulcania/build";
import { describe, expect, it } from "bun:test";
import { formatTargetDirName } from "./resolver.ts";

describe("formatTargetDirName", () => {
  it("joins platform and architecture with a hyphen", () => {
    expect(formatTargetDirName(Platform.MacOS, Architecture.ARM64)).toBe(
      "macos-arm64"
    );
    expect(formatTargetDirName(Platform.Linux, Architecture.X64)).toBe(
      "linux-x64"
    );
    expect(formatTargetDirName(Platform.Windows, Architecture.X64)).toBe(
      "windows-x64"
    );
  });
});
