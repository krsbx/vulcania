import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { downloadFile } from "./downloader.ts";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vulcania-download-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("downloadFile", () => {
  it("streams response body to disk and creates parent directories", async () => {
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("hello archive", { status: 200 })
    );
    const dest = join(makeTempDir(), "nested", "file.tar.gz");
    try {
      await downloadFile("https://example.com/file.tar.gz", dest);
      expect(readFileSync(dest, "utf8")).toBe("hello archive");
      expect(logSpy).toHaveBeenCalledWith(
        "downloaded https://example.com/file.tar.gz"
      );
    } finally {
      fetchSpy.mockRestore();
      logSpy.mockRestore();
    }
  });

  it("throws on HTTP error, removes partial file, and cancels unread body", async () => {
    let cancelled = false;
    const body = new ReadableStream({
      cancel() {
        cancelled = true;
        return Promise.reject(new Error("cancel boom"));
      },
    });
    const fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(body, { status: 404, statusText: "Not Found" })
    );
    const dest = join(makeTempDir(), "missing.tar.gz");
    try {
      await expect(
        downloadFile("https://example.com/missing.tar.gz", dest)
      ).rejects.toThrow("failed to download https://example.com/missing.tar.gz");
      expect(existsSync(dest)).toBe(false);
      expect(cancelled).toBe(true);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("throws when response body is null", async () => {
    const fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 200 })
    );
    const dest = join(makeTempDir(), "empty.tar.gz");
    try {
      await expect(
        downloadFile("https://example.com/empty.tar.gz", dest)
      ).rejects.toThrow("failed to download https://example.com/empty.tar.gz");
      expect(existsSync(dest)).toBe(false);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
