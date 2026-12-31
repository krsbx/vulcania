import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { EventEmitter } from "node:events";
import * as fs from "node:fs";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GraphWatcher } from "./watcher.ts";

class FakeWatcher extends EventEmitter {
  public closed = false;
  public close(): void {
    this.closed = true;
  }
}

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vulcania-watcher-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("GraphWatcher", () => {
  it("handles watch() throwing for missing folder", () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    const watcher = new GraphWatcher({ onChange: () => {} });
    try {
      const missing = join(
        tmpdir(),
        "vulcania-nonexistent-dir-xyz",
        "index.ts"
      );
      watcher.add([missing]);
      expect(watcher.fileCount).toBe(1);
      expect(watcher.folderCount).toBe(0);
      expect(errSpy).toHaveBeenCalledTimes(1);
    } finally {
      watcher.close();
      errSpy.mockRestore();
    }
  });

  it("handles watcher error event by closing and removing folder", () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    const fake = new FakeWatcher();
    const watchSpy = spyOn(fs, "watch").mockImplementation(
      () => fake as unknown as fs.FSWatcher
    );
    const watcher = new GraphWatcher({ onChange: () => {} });
    try {
      watcher.add(["/virtual/dir/a.ts"]);
      expect(watcher.folderCount).toBe(1);

      fake.emit("error", new Error("ENOENT"));
      expect(fake.closed).toBe(true);
      expect(watcher.folderCount).toBe(0);
      expect(errSpy).toHaveBeenCalledTimes(1);
    } finally {
      watcher.close();
      watchSpy.mockRestore();
      errSpy.mockRestore();
    }
  });

  it("reports unnamed events (null filename) and debounces changes", async () => {
    let listener: fs.WatchListener<string> | undefined;
    const fake = new FakeWatcher();
    const watchSpy = spyOn(fs, "watch").mockImplementation(
      ((_path: fs.PathLike, cb?: fs.WatchListener<string>) => {
        listener = cb;
        return fake as unknown as fs.FSWatcher;
      }) as unknown as typeof fs.watch
    );

    const calls: string[][] = [];
    const watcher = new GraphWatcher({
      debounceMs: 10,
      onChange: (files) => calls.push(files),
    });

    try {
      watcher.add(["/virtual/dir/a.ts"]);
      expect(listener).toBeDefined();

      // Unwatched file ignored
      listener!("change", "other.ts");
      // Unnamed event triggers flush with empty array
      listener!("change", null);
      // Named watched file triggers flush with absolute path
      await new Promise((r) => setTimeout(r, 30));
      expect(calls).toEqual([[]]);

      listener!("change", "a.ts");
      listener!("change", "a.ts");
      await new Promise((r) => setTimeout(r, 30));
      expect(calls).toEqual([[], ["/virtual/dir/a.ts"]]);
    } finally {
      watcher.close();
      watchSpy.mockRestore();
    }
  });

  it("replaces watched files and closes unneeded folders", () => {
    const dirA = makeTempDir();
    const dirB = makeTempDir();
    const fileA = join(dirA, "a.ts");
    const fileB = join(dirB, "b.ts");
    writeFileSync(fileA, "");
    writeFileSync(fileB, "");

    const watcher = new GraphWatcher({ onChange: () => {} });
    try {
      watcher.add([fileA, fileB]);
      expect(watcher.fileCount).toBe(2);
      expect(watcher.folderCount).toBe(2);

      watcher.replace([fileB]);
      expect(watcher.fileCount).toBe(1);
      expect(watcher.folderCount).toBe(1);
    } finally {
      watcher.close();
      expect(watcher.folderCount).toBe(0);
    }
  });
});
