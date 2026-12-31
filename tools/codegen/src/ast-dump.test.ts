import * as realChildProcess from "node:child_process";
import { afterAll, beforeEach, describe, expect, it, mock } from "bun:test";

const origSpawnSync = realChildProcess.spawnSync;
const mockSpawnSync = mock<(...args: unknown[]) => unknown>();

mock.module("node:child_process", () => ({
  ...realChildProcess,
  spawnSync: mockSpawnSync,
}));

const { dumpAst } = await import("./ast-dump.ts");

describe("dumpAst", () => {
  beforeEach(() => {
    mockSpawnSync.mockReset();
  });

  afterAll(() => {
    mock.module("node:child_process", () => ({
      ...realChildProcess,
      spawnSync: origSpawnSync,
    }));
  });

  it("parses JSON from stdout and passes -I include dirs", () => {
    mockSpawnSync.mockReturnValue({
      status: 0,
      stdout: '  {"kind":"TranslationUnitDecl"}  ',
      stderr: "",
    });
    const ast = dumpAst("SDL.h", ["/inc/a", "/inc/b"]);
    expect(ast).toEqual({ kind: "TranslationUnitDecl" });
    expect(mockSpawnSync).toHaveBeenCalledWith(
      "clang",
      [
        "-x",
        "c",
        "-fsyntax-only",
        "-Xclang",
        "-ast-dump=json",
        "-fparse-all-comments",
        "-I/inc/a",
        "-I/inc/b",
        "SDL.h",
      ],
      expect.objectContaining({ encoding: "utf8" })
    );
  });

  it("parses JSON from stderr when stdout is empty", () => {
    mockSpawnSync.mockReturnValue({
      status: 0,
      stdout: "",
      stderr: '{"from":"stderr"}',
    });
    expect(dumpAst("SDL.h")).toEqual({ from: "stderr" });
  });

  it("throws on spawn error", () => {
    mockSpawnSync.mockReturnValue({
      error: new Error("ENOENT"),
      status: null,
      stdout: "",
      stderr: "",
    });
    expect(() => dumpAst("SDL.h")).toThrow("clang spawn failed: ENOENT");
  });

  it("throws on non-zero exit status", () => {
    mockSpawnSync.mockReturnValue({
      status: 1,
      stdout: "",
      stderr: "fatal error: file not found",
    });
    expect(() => dumpAst("SDL.h")).toThrow(
      "clang ast-dump failed (1):\nfatal error: file not found"
    );
  });

  it("throws when neither stdout nor stderr contains JSON", () => {
    mockSpawnSync.mockReturnValue({
      status: 0,
      stdout: "plain text",
      stderr: null,
    });
    expect(() => dumpAst("SDL.h")).toThrow(
      "clang produced no JSON AST dump on stdout or stderr"
    );
  });

  it("throws with empty stderr when non-zero status has null stderr", () => {
    mockSpawnSync.mockReturnValue({
      status: 2,
      stdout: null,
      stderr: null,
    });
    expect(() => dumpAst("SDL.h")).toThrow("clang ast-dump failed (2):\n");
  });
});
