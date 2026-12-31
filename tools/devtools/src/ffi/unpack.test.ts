import { afterEach, describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unpack } from "./unpack.ts";

const originalPlatform = Object.getOwnPropertyDescriptor(process, "platform");
const originalSystemRoot = process.env.SystemRoot;
const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vulcania-unpack-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  if (originalPlatform) {
    Object.defineProperty(process, "platform", originalPlatform);
  }
  if (originalSystemRoot === undefined) {
    delete process.env.SystemRoot;
  } else {
    process.env.SystemRoot = originalSystemRoot;
  }
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("unpack", () => {
  it("extracts .tar.gz archives", async () => {
    const dir = makeTempDir();
    const src = join(dir, "src");
    const dest = join(dir, "dest");
    execFileSync("mkdir", ["-p", src, dest]);
    writeFileSync(join(src, "hello.txt"), "from-tgz");
    const archive = join(dir, "test.tar.gz");
    execFileSync("tar", ["-czf", archive, "-C", src, "hello.txt"]);

    await unpack(archive, dest);
    expect(readFileSync(join(dest, "hello.txt"), "utf8")).toBe("from-tgz");
  });

  it("extracts .tar archives", async () => {
    const dir = makeTempDir();
    const src = join(dir, "src");
    const dest = join(dir, "dest");
    execFileSync("mkdir", ["-p", src, dest]);
    writeFileSync(join(src, "plain.txt"), "from-tar");
    const archive = join(dir, "test.tar");
    execFileSync("tar", ["-cf", archive, "-C", src, "plain.txt"]);

    await unpack(archive, dest);
    expect(readFileSync(join(dest, "plain.txt"), "utf8")).toBe("from-tar");
  });

  it("extracts .zip archives on POSIX", async () => {
    const dir = makeTempDir();
    const src = join(dir, "src");
    const dest = join(dir, "dest");
    execFileSync("mkdir", ["-p", src, dest]);
    writeFileSync(join(src, "zipped.txt"), "from-zip");
    const archive = join(dir, "test.zip");
    execFileSync("zip", ["-j", archive, join(src, "zipped.txt")]);

    await unpack(archive, dest);
    expect(readFileSync(join(dest, "zipped.txt"), "utf8")).toBe("from-zip");
  });

  it("uses System32 bsdtar on win32 for .zip archives", async () => {
    Object.defineProperty(process, "platform", {
      value: "win32",
      configurable: true,
      enumerable: true,
    });
    delete process.env.SystemRoot;

    // On non-Windows hosts execFile fails with ENOENT targeting System32\tar.exe,
    // confirming getTarExecutable() and the win32 .zip branch ran.
    await expect(unpack("C:\\tmp\\lib.zip", "C:\\out")).rejects.toThrow(
      "tar.exe"
    );
  });

  it("throws on unsupported archive format", async () => {
    await expect(unpack("/tmp/file.rar", "/tmp/out")).rejects.toThrow(
      "unsupported archive format: /tmp/file.rar"
    );
  });
});
