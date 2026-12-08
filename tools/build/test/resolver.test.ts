import { describe, expect, test } from "bun:test";
import {
  Architecture,
  Library,
  LibraryRelativeDir,
  Platform,
} from "../src/pack/enums.ts";
import {
  getHostArchitecture,
  getHostPlatform,
  resolveLibraryFileName,
  resolveRelativeLibraryDir,
  resolveSeaOutputPath,
  resolveTargetArchitecture,
} from "../src/pack/resolver.ts";
import {
  resolveBunSeaTarget,
  resolveNodeSeaPlatform,
} from "../src/pack/sea/resolver.ts";

/** The target the resolver picks for `null` on this host */
const nativeDefault = resolveTargetArchitecture(
  getHostPlatform(),
  getHostArchitecture()
);

describe("resolveTargetArchitecture", () => {
  test("explicit architectures pass through", () => {
    expect(
      resolveTargetArchitecture(Platform.Windows, Architecture.ARM64)
    ).toBe(Architecture.ARM64);
    expect(resolveTargetArchitecture(Platform.Linux, Architecture.X64)).toBe(
      Architecture.X64
    );
    expect(resolveTargetArchitecture(Platform.MacOS, Architecture.X64)).toBe(
      Architecture.X64
    );
  });

  test("cross builds default to x64", () => {
    expect(resolveTargetArchitecture(Platform.Windows, null)).toBe(
      // A native ARM64 Windows host matches its own arch; from any other
      // host it is a cross build
      getHostPlatform() === Platform.Windows ? nativeDefault : Architecture.X64
    );
    expect(resolveTargetArchitecture(Platform.Linux, null)).toBe(
      getHostPlatform() === Platform.Linux ? nativeDefault : Architecture.X64
    );
  });

  test("native builds match the host arch", () => {
    expect(resolveTargetArchitecture(getHostPlatform(), null)).toBe(
      nativeDefault
    );
  });
});

describe("SEA targets", () => {
  test("Bun compile target", () => {
    expect(
      resolveBunSeaTarget({
        bundlePath: "bundle.js",
        executableName: "app",
        platform: Platform.Windows,
        architecture: Architecture.ARM64,
      })
    ).toBe("bun-windows-arm64");
    expect(
      resolveBunSeaTarget({
        bundlePath: "bundle.js",
        executableName: "app",
        platform: Platform.Linux,
        architecture: Architecture.ARM64,
      })
    ).toBe("bun-linux-arm64");
    expect(
      resolveBunSeaTarget({
        bundlePath: "bundle.js",
        executableName: "app",
        platform: Platform.MacOS,
        architecture: Architecture.ARM64,
      })
    ).toBe("bun-darwin-arm64");
  });

  test("Node platform uses nodejs.org naming", () => {
    expect(resolveNodeSeaPlatform(Platform.Windows)).toBe("win");
    expect(resolveNodeSeaPlatform(Platform.Linux)).toBe("linux");
    expect(resolveNodeSeaPlatform(Platform.MacOS)).toBe("darwin");
  });
});

describe("Windows ARM64 output paths", () => {
  const seaOptions = {
    bundlePath: "bundle.js",
    executableName: "app",
    platform: Platform.Windows,
    architecture: Architecture.ARM64,
  };

  test("SEA output gets the .exe suffix", () => {
    expect(resolveSeaOutputPath(seaOptions)).toBe("app.exe");
  });

  test("library filenames are arch-independent DLLs", () => {
    expect(resolveLibraryFileName(Library.SDL3, Platform.Windows)).toBe(
      "SDL3.dll"
    );
    expect(resolveLibraryFileName(Library.SDL3Image, Platform.Windows)).toBe(
      "SDL3_image.dll"
    );
  });

  test("library dir resolves relative to the binary", () => {
    expect(resolveRelativeLibraryDir(Platform.Windows)).toBe(
      LibraryRelativeDir.Windows
    );
  });
});

describe("Linux ARM64 output paths", () => {
  test("library filenames are arch-independent sonames", () => {
    expect(resolveLibraryFileName(Library.SDL3, Platform.Linux)).toBe(
      "libSDL3.so.0"
    );
    expect(resolveLibraryFileName(Library.SDL3Ttf, Platform.Linux)).toBe(
      "libSDL3_ttf.so.0"
    );
  });

  test("library dir resolves relative to the binary", () => {
    expect(resolveRelativeLibraryDir(Platform.Linux)).toBe(
      LibraryRelativeDir.Linux
    );
  });
});
