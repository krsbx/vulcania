import * as realFs from "node:fs";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  spyOn,
} from "bun:test";
import * as realAstDump from "./ast-dump.ts";
import * as realDefines from "./defines.ts";
import * as realTargets from "./targets.ts";

const origMkdirSync = realFs.mkdirSync;
const origWriteFileSync = realFs.writeFileSync;
const origDumpAst = realAstDump.dumpAst;
const origScanNumericDefines = realDefines.scanNumericDefines;
const origIncludeDirs = realTargets.includeDirs;
const origTargetIncludeDir = realTargets.targetIncludeDir;

const written = new Map<string, string>();
const mockMkdirSync = mock(() => undefined);
const mockWriteFileSync = mock((path: string, content: string) => {
  written.set(path, content);
});
const mockDumpAst = mock(() => ({ inner: [] as unknown[] }));
const mockScanNumericDefines = mock(() => ({
  defines: [
    { name: "SDLK_BACKSPACE", value: 0x08, hex: true },
    { name: "SDLK_TAB", value: 0x09, hex: true },
    { name: "SDLK_RETURN", value: 0x0d, hex: true },
    { name: "SDLK_SPACE", value: 0x20, hex: true },
    { name: "SDLK_DELETE", value: 0x7f, hex: true },
    { name: "SDLK_HOME", value: 0x4000004a, hex: true },
    { name: "SDLK_END", value: 0x4000004d, hex: true },
    { name: "SDLK_RIGHT", value: 0x4000004f, hex: true },
    { name: "SDLK_LEFT", value: 0x40000050, hex: true },
    { name: "SDLK_DOWN", value: 0x40000051, hex: true },
    { name: "SDLK_UP", value: 0x40000052, hex: true },
    { name: "SDLK_A", value: 0x61, hex: true },
    { name: "SDLK_C", value: 0x63, hex: true },
    { name: "SDLK_V", value: 0x76, hex: true },
    { name: "SDLK_X", value: 0x78, hex: true },
  ],
  skipped: 0,
}));
const mockIncludeDirs = mock(() => ["/fake/include"]);
const mockTargetIncludeDir = mock(() => "/fake/include");

mock.module("node:fs", () => ({
  ...realFs,
  mkdirSync: mockMkdirSync,
  writeFileSync: mockWriteFileSync,
}));
mock.module("./ast-dump.ts", () => ({
  ...realAstDump,
  dumpAst: mockDumpAst,
}));
mock.module("./defines.ts", () => ({
  ...realDefines,
  scanNumericDefines: mockScanNumericDefines,
}));
mock.module("./targets.ts", () => ({
  ...realTargets,
  includeDirs: mockIncludeDirs,
  targetIncludeDir: mockTargetIncludeDir,
}));

const { generateTarget } = await import("./generate.ts");

describe("generateTarget", () => {
  let logSpy: ReturnType<typeof spyOn>;
  let errSpy: ReturnType<typeof spyOn>;
  let exitSpy: ReturnType<typeof spyOn>;
  let bunFileSpy: ReturnType<typeof spyOn>;

  beforeEach(() => {
    written.clear();
    mockMkdirSync.mockClear();
    mockWriteFileSync.mockClear();
    mockDumpAst.mockClear();
    mockScanNumericDefines.mockClear();
    mockIncludeDirs.mockClear();
    mockTargetIncludeDir.mockClear();
    logSpy = spyOn(console, "log").mockImplementation(() => {});
    errSpy = spyOn(console, "error").mockImplementation(() => {});
    exitSpy = spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`process.exit:${code}`);
    });
  });

  afterEach(() => {
    logSpy.mockRestore();
    errSpy.mockRestore();
    exitSpy.mockRestore();
    bunFileSpy?.mockRestore();
  });

  afterAll(() => {
    mock.module("node:fs", () => ({
      ...realFs,
      mkdirSync: origMkdirSync,
      writeFileSync: origWriteFileSync,
    }));
    mock.module("./ast-dump.ts", () => ({
      ...realAstDump,
      dumpAst: origDumpAst,
    }));
    mock.module("./defines.ts", () => ({
      ...realDefines,
      scanNumericDefines: origScanNumericDefines,
    }));
    mock.module("./targets.ts", () => ({
      ...realTargets,
      includeDirs: origIncludeDirs,
      targetIncludeDir: origTargetIncludeDir,
    }));
  });

  it("writes all 5 files for sdl target including core keycodes", async () => {
    mockScanNumericDefines.mockReturnValueOnce({
      defines: mockScanNumericDefines().defines,
      skipped: 3,
    });
    await generateTarget(
      {
        name: "sdl",
        origin: "SDL3 headers",
        headerRel: "SDL3/SDL.h",
        prefixes: ["SDL_", "SDLK_"],
        definesSubdir: "SDL3",
        vendor: "SDL",
      },
      false
    );

    expect(written.size).toBe(5);
    expect([...written.keys()].some((k) => k.endsWith("generated/keycodes.ts"))).toBe(
      true
    );
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining("(3 non-numeric defines skipped)")
    );
  });

  it("writes 4 files for satellite target without definesSubdir", async () => {
    await generateTarget(
      {
        name: "image",
        origin: "SDL3_image headers",
        headerRel: "SDL3_image/SDL_image.h",
        prefixes: ["IMG_"],
        vendor: "SDL_image",
      },
      false
    );

    expect(written.size).toBe(4);
    expect(mockScanNumericDefines).not.toHaveBeenCalled();
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining("codegen[image]: 0 functions, 0 enums, 0 defines")
    );
  });

  it("passes check mode when existing file contents match generated output", async () => {
    await generateTarget(
      {
        name: "image",
        origin: "SDL3_image headers",
        headerRel: "SDL3_image/SDL_image.h",
        prefixes: ["IMG_"],
        vendor: "SDL_image",
      },
      false
    );
    bunFileSpy = spyOn(Bun, "file").mockImplementation(
      (p) =>
        ({
          text: async () => written.get(String(p)) ?? "",
        }) as unknown as ReturnType<typeof Bun.file>
    );

    await generateTarget(
      {
        name: "image",
        origin: "SDL3_image headers",
        headerRel: "SDL3_image/SDL_image.h",
        prefixes: ["IMG_"],
        vendor: "SDL_image",
      },
      true
    );
    expect(logSpy).toHaveBeenCalledWith("codegen[image]: up to date");
  });

  it("exits 1 in check mode when a generated file is missing or stale", async () => {
    bunFileSpy = spyOn(Bun, "file").mockImplementation(
      () =>
        ({
          text: async () => {
            throw new Error("missing");
          },
        }) as unknown as ReturnType<typeof Bun.file>
    );

    await expect(
      generateTarget(
        {
          name: "image",
          origin: "SDL3_image headers",
          headerRel: "SDL3_image/SDL_image.h",
          prefixes: ["IMG_"],
          vendor: "SDL_image",
        },
        true
      )
    ).rejects.toThrow("process.exit:1");
    expect(errSpy).toHaveBeenCalledWith(
      expect.stringContaining("is out of date")
    );
  });
});
