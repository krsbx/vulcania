import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import * as fs from "node:fs";
import * as fsPromises from "node:fs/promises";
import { resolve } from "node:path";
import * as bundler from "../bundler/index.ts";
import {
  Architecture,
  Library,
  type LibraryRelativeDir,
  Platform,
} from "../enums.ts";
import * as resolver from "../resolver.ts";
import * as seaModule from "../sea/index.ts";
import {
  copyLibraries,
  copyWorkers,
  moveBinary,
  resolvePackageDir,
  runPackPipeline,
} from "./shared.ts";

describe("pack/packer/shared", () => {
  let existsSpy: ReturnType<typeof spyOn<typeof fs, "existsSync">>;
  let chmodSpy: ReturnType<typeof spyOn<typeof fsPromises, "chmod">>;
  let copySpy: ReturnType<typeof spyOn<typeof fsPromises, "copyFile">>;
  let mkdirSpy: ReturnType<typeof spyOn<typeof fsPromises, "mkdir">>;
  let readdirSpy: ReturnType<typeof spyOn<typeof fsPromises, "readdir">>;
  let readFileSpy: ReturnType<typeof spyOn<typeof fsPromises, "readFile">>;
  let rmSpy: ReturnType<typeof spyOn<typeof fsPromises, "rm">>;
  let writeFileSpy: ReturnType<typeof spyOn<typeof fsPromises, "writeFile">>;
  let bundleSpy: ReturnType<typeof spyOn<typeof bundler, "bundle">>;
  let seaSpy: ReturnType<typeof spyOn<typeof seaModule, "sea">>;
  let logSpy: ReturnType<typeof spyOn<typeof console, "log">>;
  let warnSpy: ReturnType<typeof spyOn<typeof console, "warn">>;

  beforeEach(() => {
    existsSpy = spyOn(fs, "existsSync").mockReturnValue(true);
    chmodSpy = spyOn(fsPromises, "chmod").mockResolvedValue(undefined);
    copySpy = spyOn(fsPromises, "copyFile").mockResolvedValue(undefined);
    mkdirSpy = spyOn(fsPromises, "mkdir").mockResolvedValue(undefined);
    readdirSpy = spyOn(fsPromises, "readdir").mockResolvedValue([] as never);
    readFileSpy = spyOn(fsPromises, "readFile").mockResolvedValue(
      "sdl.IMG_Load(p)" as never
    );
    rmSpy = spyOn(fsPromises, "rm").mockResolvedValue(undefined);
    writeFileSpy = spyOn(fsPromises, "writeFile").mockResolvedValue(undefined);
    bundleSpy = spyOn(bundler, "bundle").mockResolvedValue(undefined);
    seaSpy = spyOn(seaModule, "sea").mockResolvedValue(undefined);
    logSpy = spyOn(console, "log").mockImplementation(() => {});
    warnSpy = spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    existsSpy.mockRestore();
    chmodSpy.mockRestore();
    copySpy.mockRestore();
    mkdirSpy.mockRestore();
    readdirSpy.mockRestore();
    readFileSpy.mockRestore();
    rmSpy.mockRestore();
    writeFileSpy.mockRestore();
    bundleSpy.mockRestore();
    seaSpy.mockRestore();
    logSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it("runPackPipeline detects libraries, runs sea + callback, and cleans up", async () => {
    let seenLibs: Library[] = [];

    await runPackPipeline(
      {
        entryPoint: "src/main.ts",
        outputDir: "/out",
        name: "demo",
        displayName: "Demo",
        author: null,
        description: null,
        bundleId: "com.example.demo",
        version: "1.2.3",
        icon: "app.png",
        platform: Platform.Linux,
        architecture: Architecture.X64,
      },
      async (seaOpts, libs) => {
        seenLibs = libs;
        expect(seaOpts.bundlePath).toBe(resolve("/out", "bundle.js"));
        expect(seaOpts.executableName).toBe("demo");
      }
    );

    expect(bundleSpy).toHaveBeenCalledTimes(1);
    expect(seaSpy).toHaveBeenCalledTimes(1);
    expect(seenLibs).toEqual([Library.SDL3, Library.SDL3Image]);
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining("detected from the bundle")
    );
    expect(rmSpy).toHaveBeenCalledWith(resolve("/out", "bundle.js"));
    expect(rmSpy).toHaveBeenCalledWith(resolve("/out", "workers"), {
      recursive: true,
      force: true,
    });
  });

  it("runPackPipeline uses explicit libraries (always including SDL3) and forwards extraSeaOptions", async () => {
    let seenLibs: Library[] = [];

    await runPackPipeline(
      {
        entryPoint: "src/main.ts",
        outputDir: "/out",
        name: "demo",
        displayName: "Demo",
        author: null,
        description: null,
        bundleId: "com.example.demo",
        version: "1.2.3",
        icon: "app.ico",
        platform: Platform.Windows,
        architecture: Architecture.X64,
        libraries: [Library.SDL3Ttf, Library.SDL3Ttf],
      },
      (_seaOpts, libs) => {
        seenLibs = libs;
      },
      { windows: { hideConsole: true, title: "Demo", version: "1.2.3", description: "D" } }
    );

    expect(seenLibs).toEqual([Library.SDL3, Library.SDL3Ttf]);
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining("from options")
    );
    expect(seaSpy.mock.calls[0]?.[0]?.windows?.hideConsole).toBe(true);
  });

  it("resolvePackageDir builds <outputDir>/<name>-<platform>-<arch>", () => {
    const dir = resolvePackageDir({
      entryPoint: "src/main.ts",
      outputDir: "/out",
      name: "demo",
      displayName: "Demo",
      author: null,
      description: null,
      bundleId: "com.example.demo",
      version: "1.0.0",
      icon: "app.icns",
      platform: Platform.MacOS,
      architecture: Architecture.ARM64,
    });

    expect(dir).toBe(resolve("/out", "demo-darwin-arm64"));
  });

  it("moveBinary creates dir, copies binary, removes source, and chmods 0755", async () => {
    await moveBinary("/out/demo", "/out/pkg/demo");

    expect(mkdirSpy).toHaveBeenCalledWith("/out/pkg", { recursive: true });
    expect(copySpy).toHaveBeenCalledWith("/out/demo", "/out/pkg/demo");
    expect(rmSpy).toHaveBeenCalledWith("/out/demo");
    expect(chmodSpy).toHaveBeenCalledWith("/out/pkg/demo", 0o755);
  });

  it("copyLibraries rejects overwriting library source or parent of binary", async () => {
    await expect(
      copyLibraries({
        libraryDir: "/pkg/lib",
        platform: Platform.Linux,
        binaryPath: "/pkg/demo",
        libraries: [Library.SDL3],
      })
    ).rejects.toThrow("would overwrite the library source");

    // On macOS/Linux/Windows relative lib dir is ../lib or ../Resources/lib;
    // simulate binary inside lib dir? Easier: verify source-inside-output guard works.
    await expect(
      copyLibraries({
        libraryDir: "/pkg/lib/nested",
        platform: Platform.Linux,
        binaryPath: "/pkg/demo",
        libraries: [Library.SDL3],
      })
    ).rejects.toThrow("would overwrite the library source");

    const relSpy = spyOn(resolver, "resolveRelativeLibraryDir").mockReturnValue(
      ".." as LibraryRelativeDir
    );
    try {
      await expect(
        copyLibraries({
          libraryDir: "/external/libs",
          platform: Platform.Linux,
          binaryPath: "/pkg/demo",
          libraries: [Library.SDL3],
        })
      ).rejects.toThrow("resolves to a parent of /pkg/demo");
    } finally {
      relSpy.mockRestore();
    }
  });

  it("copyLibraries copies present libs, skips SDL3Shadercross, warns on missing libs/licenses, and merges notices", async () => {
    const existing = new Set<string>([
      resolve("/libs", "libSDL3.so.0"),
      resolve("/libs", "SDL3-THIRD-PARTY-LICENSES.md"),
    ]);
    existsSpy.mockImplementation((p) => existing.has(String(p)));
    readFileSpy.mockResolvedValue("  MIT License  \n" as never);

    await copyLibraries({
      libraryDir: "/libs",
      platform: Platform.Linux,
      binaryPath: "/pkg/demo",
      libraries: [Library.SDL3, Library.SDL3Image, Library.SDL3Shadercross],
    });

    expect(rmSpy).toHaveBeenCalledWith(resolve("/pkg/lib"), {
      recursive: true,
      force: true,
    });
    expect(copySpy).toHaveBeenCalledTimes(1);
    expect(copySpy).toHaveBeenCalledWith(
      resolve("/libs", "libSDL3.so.0"),
      resolve("/pkg/lib", "libSDL3.so.0")
    );
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("[WARNING] Missing:")
    );
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("No licence file for:")
    );
    expect(writeFileSpy).toHaveBeenCalledTimes(1);
    expect(writeFileSpy.mock.calls[0]?.[0]).toBe(
      resolve("/pkg", "THIRD-PARTY-LICENSES.md")
    );
    expect(writeFileSpy.mock.calls[0]?.[1]).toContain("MIT License");
  });

  it("copyLibraries skips writing THIRD-PARTY-LICENSES.md when no license files exist", async () => {
    existsSpy.mockReturnValue(false);

    await copyLibraries({
      libraryDir: "/libs",
      platform: Platform.Linux,
      binaryPath: "/pkg/demo",
      libraries: [Library.SDL3],
    });

    expect(writeFileSpy).not.toHaveBeenCalled();
  });

  it("copyWorkers handles missing dir, empty dir, and copies worker files", async () => {
    existsSpy.mockReturnValue(false);
    await copyWorkers({
      workersDir: "/out/workers",
      platform: Platform.Linux,
      binaryPath: "/pkg/demo",
    });
    expect(readdirSpy).not.toHaveBeenCalled();

    existsSpy.mockReturnValue(true);
    readdirSpy.mockResolvedValue([] as never);
    await copyWorkers({
      workersDir: "/out/workers",
      platform: Platform.Linux,
      binaryPath: "/pkg/demo",
    });
    expect(copySpy).not.toHaveBeenCalled();

    readdirSpy.mockResolvedValue(["render.js", "audio.js"] as never);
    await copyWorkers({
      workersDir: "/out/workers",
      platform: Platform.Linux,
      binaryPath: "/pkg/demo",
    });
    expect(rmSpy).toHaveBeenCalledWith(resolve("/pkg/workers"), {
      recursive: true,
      force: true,
    });
    expect(copySpy).toHaveBeenCalledTimes(2);
  });
});
