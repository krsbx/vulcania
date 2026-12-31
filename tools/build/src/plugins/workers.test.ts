import { afterEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TsdownPlugin } from "tsdown";
import { workersPlugin } from "./workers.ts";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vulcania-workers-"));
  tempDirs.push(dir);
  return dir;
}

function callTransform(
  plugin: TsdownPlugin,
  code: string,
  id: string
): string | null {
  const fn = plugin.transform;
  if (typeof fn !== "function") throw new Error("transform not callable");
  return (fn as (code: string, id: string) => string | null)(code, id);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("workersPlugin", () => {
  it("returns null when Worker or import.meta.url is absent", () => {
    const collected = new Map<string, string>();
    const plugin = workersPlugin(collected);
    expect(callTransform(plugin, "const x = 1;", "/tmp/a.ts")).toBeNull();
    expect(callTransform(plugin, "new Worker('x')", "/tmp/a.ts")).toBeNull();
    expect(
      callTransform(plugin, "const u = import.meta.url;", "/tmp/a.ts")
    ).toBeNull();
    expect(collected.size).toBe(0);
  });

  it("returns null when keywords exist without matching pattern", () => {
    const collected = new Map<string, string>();
    const plugin = workersPlugin(collected);
    expect(
      callTransform(
        plugin,
        "class Worker {}; const u = import.meta.url;",
        "/tmp/a.ts"
      )
    ).toBeNull();
    expect(collected.size).toBe(0);
  });

  it("resolves existing file, .js->.ts, .ts->.js, and fallback paths", () => {
    const root = makeTempDir();
    const dirA = join(root, "a");
    const dirB = join(root, "b");
    mkdirSync(dirA);
    mkdirSync(dirB);

    const exact = join(dirA, "exact.ts");
    const onlyTs = join(dirA, "only-ts.ts");
    const onlyJs = join(dirA, "only-js.js");
    const dupB = join(dirB, "exact.ts");
    writeFileSync(exact, "");
    writeFileSync(onlyTs, "");
    writeFileSync(onlyJs, "");
    writeFileSync(dupB, "");

    const collected = new Map<string, string>();
    const plugin = workersPlugin(collected);

    const code = [
      'new Worker(new URL("./exact.ts", import.meta.url));',
      'new Worker(new URL("./only-ts.js", import.meta.url));',
      'new Worker(new URL("./only-js.ts", import.meta.url));',
      'new Worker(new URL("./missing.mjs", import.meta.url));',
      'new Worker(new URL("./exact.ts", import.meta.url));',
    ].join("\n");

    const rewritten = callTransform(plugin, code, join(dirA, "entry.ts"));
    expect(rewritten).toContain("__vulcaniaWorkerUrl(\"exact.js\")");
    expect(rewritten).toContain("__vulcaniaWorkerUrl(\"only-ts.js\")");
    expect(rewritten).toContain("__vulcaniaWorkerUrl(\"only-js.js\")");
    expect(rewritten).toContain('__vulcaniaWorkerUrl("missing.js")');

    expect(collected.get(exact)).toBe("exact.js");
    expect(collected.get(onlyTs)).toBe("only-ts.js");
    expect(collected.get(onlyJs)).toBe("only-js.js");
    expect(collected.get(join(dirA, "missing.mjs"))).toBe("missing.js");

    // Duplicate basename from another directory gets suffixed
    callTransform(
      plugin,
      'new Worker(new URL("./exact.ts", import.meta.url));',
      join(dirB, "entry.ts")
    );
    expect(collected.get(dupB)).toBe("exact-2.js");
  });
});
