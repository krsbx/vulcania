import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GraphWatcher } from "../src/dev/watcher.ts";

const DEBOUNCE_MS = 30;

/** Long enough for the platform's event plus the debounce */
const settle = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, DEBOUNCE_MS + 300));

let dir: string;
let changes: string[][];
let watcher: GraphWatcher;

const file = (name: string): string => join(dir, name);

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "vulcania-watch-"));
  writeFileSync(file("app.ts"), "1");
  writeFileSync(file("other.ts"), "1");
  changes = [];
  watcher = new GraphWatcher({
    debounceMs: DEBOUNCE_MS,
    onChange: (files) => changes.push(files),
  });
  // Let the platform watcher attach before the first write
  await settle();
});

afterEach(() => {
  watcher.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("GraphWatcher", () => {
  test("an in-place write to a watched file reports it", async () => {
    watcher.add([file("app.ts")]);
    await settle();

    writeFileSync(file("app.ts"), "2");
    await settle();

    expect(changes).toEqual([[file("app.ts")]]);
  });

  test("a save by temp file + rename reports the watched file", async () => {
    watcher.add([file("app.ts")]);
    await settle();

    writeFileSync(file(".app.ts.tmp"), "2");
    renameSync(file(".app.ts.tmp"), file("app.ts"));
    await settle();

    expect(changes).toEqual([[file("app.ts")]]);
  });

  test("files outside the graph never trigger, even in a watched folder", async () => {
    watcher.add([file("app.ts")]);
    await settle();

    writeFileSync(file("other.ts"), "2");
    writeFileSync(file("new.ts"), "1");
    await settle();

    expect(changes).toEqual([]);
  });

  test("a burst of writes collapses into one change", async () => {
    watcher.add([file("app.ts"), file("other.ts")]);
    await settle();

    writeFileSync(file("app.ts"), "2");
    writeFileSync(file("other.ts"), "2");
    writeFileSync(file("app.ts"), "3");
    await settle();

    expect(changes).toHaveLength(1);
    expect(changes[0]?.sort()).toEqual([file("app.ts"), file("other.ts")]);
  });

  test("replace drops files no longer imported, and their folders", async () => {
    mkdirSync(file("lib"));
    const libFile = file("lib/util.ts");
    writeFileSync(libFile, "1");

    watcher.add([file("app.ts"), libFile]);
    expect(watcher.fileCount).toBe(2);
    expect(watcher.folderCount).toBe(2);

    watcher.replace([file("app.ts")]);
    expect(watcher.fileCount).toBe(1);
    expect(watcher.folderCount).toBe(1);
    await settle();

    writeFileSync(libFile, "2");
    await settle();
    expect(changes).toEqual([]);

    writeFileSync(file("app.ts"), "2");
    await settle();
    expect(changes).toEqual([[file("app.ts")]]);
  });
});
