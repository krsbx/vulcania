import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bundle } from "../src/pack/bundler/index.ts";
import { Platform, WorkerRelativeDir } from "../src/pack/enums.ts";
import { resolveRelativeWorkerDir } from "../src/pack/resolver.ts";

describe("worker bundling", () => {
  const tempDirs: string[] = [];

  afterAll(async () => {
    for (const dir of tempDirs) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("resolves platform worker relative directories", () => {
    expect(resolveRelativeWorkerDir(Platform.MacOS)).toBe(
      WorkerRelativeDir.MacOS
    );
    expect(resolveRelativeWorkerDir(Platform.Linux)).toBe(
      WorkerRelativeDir.Linux
    );
    expect(resolveRelativeWorkerDir(Platform.Windows)).toBe(
      WorkerRelativeDir.Windows
    );
  });

  test("bundles and minifies worker entries separately from bundle.js", async () => {
    const dir = await mkdtemp(join(tmpdir(), "vulcania-worker-bundle-"));
    tempDirs.push(dir);

    const workerPath = join(dir, "compute.worker.ts");
    const secondWorkerPath = join(dir, "second.worker.ts");
    const entryPath = join(dir, "app.ts");
    const outDir = join(dir, "out");

    await writeFile(
      workerPath,
      `import { parentPort } from "node:worker_threads";\nparentPort?.on("message", (n: number) => parentPort?.postMessage(n * 2));\n`
    );
    await writeFile(
      secondWorkerPath,
      `import { parentPort } from "node:worker_threads";\nparentPort?.on("message", (n: number) => parentPort?.postMessage(n + 1));\n`
    );
    await writeFile(
      entryPath,
      `import { Worker } from "node:worker_threads";\nexport const w1 = new Worker(new URL("./compute.worker.ts", import.meta.url));\nexport const w2 = new Worker(new URL("./second.worker.ts", import.meta.url));\n`
    );

    await bundle(entryPath, outDir);

    const mainBundle = await readFile(join(outDir, "bundle.js"), "utf8");
    const workerBundle = await readFile(
      join(outDir, "workers", "compute.worker.js"),
      "utf8"
    );
    const secondWorkerBundle = await readFile(
      join(outDir, "workers", "second.worker.js"),
      "utf8"
    );

    expect(mainBundle).toContain("VULCANIA_WORKERS_DIR");
    expect(mainBundle).toContain("compute.worker.js");
    expect(mainBundle).toContain("second.worker.js");
    expect(workerBundle).toContain("parentPort");
    expect(workerBundle.includes("\n")).toBe(false);
    expect(secondWorkerBundle).toContain("parentPort");
    expect(secondWorkerBundle.includes("\n")).toBe(false);
  });
});
