import { afterEach, describe, expect, it, spyOn } from "bun:test";
import * as tsdownPkg from "tsdown";
import { createRequirePlugin, lazyLoadFfiPlugin } from "../plugins/index.ts";
import { build } from "./esm.ts";

describe("build/esm", () => {
  afterEach(() => {
    spyOn(tsdownPkg, "build").mockRestore();
  });

  it("calls tsdown with ESM defaults and forwards option overrides", async () => {
    const spy = spyOn(tsdownPkg, "build").mockResolvedValue([] as never);

    await build("/pkg/root");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toEqual({
      cwd: "/pkg/root",
      entry: ["src/**/*.ts", "!src/**/*.d.ts", "!src/**/*.test.ts"],
      deps: { neverBundle: ["bun"] },
      format: ["esm"],
      outDir: "dist",
      fixedExtension: false,
      minify: false,
      treeshake: true,
      sourcemap: false,
      clean: false,
      dts: false,
      plugins: [lazyLoadFfiPlugin, createRequirePlugin],
    });

    await build("/pkg/other", { sourcemap: true, outDir: "custom/esm" });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls[1]?.[0]).toMatchObject({
      cwd: "/pkg/other",
      sourcemap: true,
      outDir: "custom/esm",
    });

    spy.mockRestore();
  });
});
