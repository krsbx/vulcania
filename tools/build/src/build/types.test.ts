import { EventEmitter } from "node:events";
import * as realChildProcess from "node:child_process";
import * as realFsPromises from "node:fs/promises";
import { afterAll, beforeEach, describe, expect, it, mock } from "bun:test";
import { resolve } from "node:path";

const origSpawn = realChildProcess.spawn;
const origWriteFile = realFsPromises.writeFile;
const origRm = realFsPromises.rm;

const spawnBehavior: { mode: "ok" | "nonzero" | "error" } = { mode: "ok" };
const written: Array<{ path: string; content: string }> = [];
const removed: string[] = [];

const spawnMock = mock((_cmd: string, _args: string[], _opts: unknown) => {
  const child = new EventEmitter();
  queueMicrotask(() => {
    if (spawnBehavior.mode === "ok") child.emit("close", 0);
    else if (spawnBehavior.mode === "nonzero") child.emit("close", 2);
    else child.emit("error", new Error("spawn failed"));
  });
  return child;
});

const writeFileMock = mock(async (path: string, content: string) => {
  written.push({ path, content });
});

const rmMock = mock(async (path: string) => {
  removed.push(path);
});

await mock.module("node:child_process", () => ({
  ...realChildProcess,
  spawn: spawnMock,
}));
await mock.module("node:fs/promises", () => ({
  ...realFsPromises,
  writeFile: writeFileMock,
  rm: rmMock,
}));

const modPath = "./types.ts?mocked=1";
const { build } = (await import(modPath)) as typeof import("./types.ts");

afterAll(async () => {
  await mock.module("node:child_process", () => ({
    ...realChildProcess,
    spawn: origSpawn,
  }));
  await mock.module("node:fs/promises", () => ({
    ...realFsPromises,
    writeFile: origWriteFile,
    rm: origRm,
  }));
});

describe("build/types", () => {
  beforeEach(() => {
    spawnBehavior.mode = "ok";
    written.length = 0;
    removed.length = 0;
    spawnMock.mockClear();
  });

  it("writes temp tsconfig, invokes tsc, and removes temp tsconfig on success", async () => {
    await build("/pkg", "out");

    const tsconfig = resolve("/pkg", "tsconfig.types.tmp.json");
    expect(written).toHaveLength(1);
    expect(written[0]?.path).toBe(tsconfig);
    expect(JSON.parse(written[0]?.content ?? "{}").compilerOptions.outDir).toBe(
      resolve("/pkg", "out")
    );
    expect(spawnMock).toHaveBeenCalledTimes(1);
    expect(removed).toEqual([tsconfig]);
  });

  it("rejects on non-zero exit code and still cleans up temp tsconfig", async () => {
    spawnBehavior.mode = "nonzero";
    await expect(build("/pkg")).rejects.toThrow("exited with 2");
    expect(removed).toEqual([resolve("/pkg", "tsconfig.types.tmp.json")]);
  });

  it("rejects on spawn error event and still cleans up temp tsconfig", async () => {
    spawnBehavior.mode = "error";
    await expect(build("/pkg")).rejects.toThrow("spawn failed");
    expect(removed).toEqual([resolve("/pkg", "tsconfig.types.tmp.json")]);
  });
});
