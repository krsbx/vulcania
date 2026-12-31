import { afterEach, describe, expect, it, spyOn } from "bun:test";
import * as fsPromises from "node:fs/promises";
import { resolve } from "node:path";
import * as tsdownPkg from "tsdown";
import { bundle } from "./index.ts";

describe("pack/bundler", () => {
  afterEach(() => {
    spyOn(tsdownPkg, "build").mockRestore();
    spyOn(fsPromises, "rm").mockRestore();
  });

  it("bundles entry without metadata and skips worker pass when none collected", async () => {
    const buildSpy = spyOn(tsdownPkg, "build").mockResolvedValue([] as never);
    const rmSpy = spyOn(fsPromises, "rm").mockResolvedValue(undefined);

    await bundle("src/app.ts", "/out");

    expect(buildSpy).toHaveBeenCalledTimes(1);
    const cfg = buildSpy.mock.calls[0]?.[0] as {
      outDir: string;
      outExtensions: () => { js: string };
      plugins: Array<{ name: string }>;
    };
    expect(cfg.outDir).toBe("/out");
    expect(cfg.outExtensions()).toEqual({ js: ".js" });
    expect(cfg.plugins.some((p) => p.name === "app-metadata")).toBe(false);
    expect(rmSpy).not.toHaveBeenCalled();

    buildSpy.mockRestore();
    rmSpy.mockRestore();
  });

  it("includes app metadata plugin and bundles collected workers separately", async () => {
    const rmSpy = spyOn(fsPromises, "rm").mockResolvedValue(undefined);
    const buildSpy = spyOn(tsdownPkg, "build").mockImplementation(
      (async (cfg: {
        plugins?: Array<{
          name: string;
          transform?: (code: string, id: string) => unknown;
        }>;
      }) => {
        const workersPlugin = cfg.plugins?.find(
          (p) => p.name === "vulcania-workers"
        );
        if (workersPlugin && typeof workersPlugin.transform === "function") {
          workersPlugin.transform(
            'new Worker(new URL("./render.worker.ts", import.meta.url))',
            "/project/src/main.ts"
          );
        }
        return [];
      }) as never
    );

    await bundle("src/app.ts", "/out", {
      name: "Demo",
      version: "1.0.0",
      identifier: "com.example.demo",
    });

    expect(buildSpy).toHaveBeenCalledTimes(2);
    const mainCfg = buildSpy.mock.calls[0]?.[0] as {
      plugins: Array<{ name: string }>;
    };
    expect(mainCfg.plugins.some((p) => p.name === "app-metadata")).toBe(true);

    expect(rmSpy).toHaveBeenCalledWith(resolve("/out", "workers"), {
      recursive: true,
      force: true,
    });

    const workerCfg = buildSpy.mock.calls[1]?.[0] as {
      entry: Record<string, string>;
      outDir: string;
      outExtensions: () => { js: string };
    };
    expect(workerCfg.outDir).toBe(resolve("/out", "workers"));
    expect(workerCfg.outExtensions()).toEqual({ js: ".js" });
    expect(Object.keys(workerCfg.entry).length).toBe(1);

    buildSpy.mockRestore();
    rmSpy.mockRestore();
  });
});
