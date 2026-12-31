import { afterEach, describe, expect, it } from "bun:test";
import { resolve } from "node:path";
import {
  Architecture,
  Library,
  LibraryRelativeDir,
  Platform,
  WorkerRelativeDir,
} from "./enums.ts";
import {
  resolveLibraryFileName,
  resolveRelativeLibraryDir,
  resolveRelativeWorkerDir,
  resolveSeaOutputPath,
  resolveTargetArchitecture,
} from "./resolver.ts";

const originalPlatform = Object.getOwnPropertyDescriptor(process, "platform");
const originalArch = Object.getOwnPropertyDescriptor(process, "arch");

function setHost(platform: string, arch: string): void {
  Object.defineProperty(process, "platform", {
    value: platform,
    configurable: true,
    enumerable: true,
  });
  Object.defineProperty(process, "arch", {
    value: arch,
    configurable: true,
    enumerable: true,
  });
}

afterEach(() => {
  if (originalPlatform) {
    Object.defineProperty(process, "platform", originalPlatform);
  }
  if (originalArch) {
    Object.defineProperty(process, "arch", originalArch);
  }
});

describe("resolveTargetArchitecture", () => {
  it("returns explicit architecture", () => {
    expect(resolveTargetArchitecture(Platform.Linux, Architecture.ARM64)).toBe(
      Architecture.ARM64
    );
    expect(resolveTargetArchitecture(Platform.MacOS, Architecture.X64)).toBe(
      Architecture.X64
    );
  });

  it("uses ARM64 for native ARM64 host when omitted", () => {
    setHost("darwin", "arm64");
    expect(resolveTargetArchitecture(Platform.MacOS, undefined)).toBe(
      Architecture.ARM64
    );
    expect(resolveTargetArchitecture(Platform.MacOS, null)).toBe(
      Architecture.ARM64
    );
  });

  it("defaults to X64 for cross-target or X64 host when omitted", () => {
    setHost("darwin", "arm64");
    expect(resolveTargetArchitecture(Platform.Linux, undefined)).toBe(
      Architecture.X64
    );
    setHost("linux", "x64");
    expect(resolveTargetArchitecture(Platform.Linux, undefined)).toBe(
      Architecture.X64
    );
  });
});

describe("resolveRelativeLibraryDir", () => {
  it("returns platform library directories", () => {
    expect(resolveRelativeLibraryDir(Platform.Windows)).toBe(
      LibraryRelativeDir.Windows
    );
    expect(resolveRelativeLibraryDir(Platform.Linux)).toBe(
      LibraryRelativeDir.Linux
    );
    expect(resolveRelativeLibraryDir(Platform.MacOS)).toBe(
      LibraryRelativeDir.MacOS
    );
  });

  it("throws on unsupported platform", () => {
    expect(() =>
      resolveRelativeLibraryDir("freebsd" as Platform)
    ).toThrow("Unsupported platform: freebsd!");
  });
});

describe("resolveRelativeWorkerDir", () => {
  it("returns platform worker directories", () => {
    expect(resolveRelativeWorkerDir(Platform.Windows)).toBe(
      WorkerRelativeDir.Windows
    );
    expect(resolveRelativeWorkerDir(Platform.Linux)).toBe(
      WorkerRelativeDir.Linux
    );
    expect(resolveRelativeWorkerDir(Platform.MacOS)).toBe(
      WorkerRelativeDir.MacOS
    );
  });

  it("throws on unsupported platform", () => {
    expect(() =>
      resolveRelativeWorkerDir("freebsd" as Platform)
    ).toThrow("Unsupported platform: freebsd!");
  });
});

describe("resolveLibraryFileName", () => {
  it("resolves known library filenames", () => {
    expect(resolveLibraryFileName(Library.SDL3, Platform.MacOS)).toBe(
      "libSDL3.0.dylib"
    );
    expect(resolveLibraryFileName(Library.SDL3Image, Platform.Linux)).toBe(
      "libSDL3_image.so.0"
    );
    expect(resolveLibraryFileName(Library.SDL3Ttf, Platform.Windows)).toBe(
      "SDL3_ttf.dll"
    );
  });

  it("throws when library entry is missing for platform", () => {
    expect(() =>
      resolveLibraryFileName("SDL3_unknown" as Library, Platform.MacOS)
    ).toThrow("Unsupported platform: macos!");
  });
});

describe("resolveSeaOutputPath", () => {
  it("keeps executable name on non-Windows platforms", () => {
    expect(
      resolveSeaOutputPath({
        bundlePath: "bundle.js",
        executableName: "myapp",
        platform: Platform.Linux,
        outputDir: "",
      })
    ).toBe("myapp");
  });

  it("appends .exe on Windows when missing", () => {
    expect(
      resolveSeaOutputPath({
        bundlePath: "bundle.js",
        executableName: "myapp",
        platform: Platform.Windows,
        outputDir: "",
      })
    ).toBe("myapp.exe");
  });

  it("preserves .exe on Windows when already present", () => {
    expect(
      resolveSeaOutputPath({
        bundlePath: "bundle.js",
        executableName: "myapp.exe",
        platform: Platform.Windows,
        outputDir: "",
      })
    ).toBe("myapp.exe");
  });

  it("resolves against outputDir when provided", () => {
    expect(
      resolveSeaOutputPath({
        bundlePath: "bundle.js",
        executableName: "myapp",
        platform: Platform.MacOS,
        outputDir: "dist/out",
      })
    ).toBe(resolve("dist/out", "myapp"));
  });
});
