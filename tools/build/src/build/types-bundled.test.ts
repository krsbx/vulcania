import { afterEach, describe, expect, it, spyOn } from "bun:test";
import * as tsdownPkg from "tsdown";
import { build } from "./types-bundled.ts";
import * as tsHelper from "./typescript.ts";

describe("build/types-bundled", () => {
  afterEach(() => {
    spyOn(tsdownPkg, "build").mockRestore();
    spyOn(tsHelper, "getTsNativeModuleUrl").mockRestore();
  });

  it("calls tsdown in dtsOnly mode with default outDir and tsgo moduleUrl", async () => {
    const urlSpy = spyOn(tsHelper, "getTsNativeModuleUrl").mockReturnValue(
      "file:///mock/ts-native/index.js"
    );
    const spy = spyOn(tsdownPkg, "build").mockResolvedValue([] as never);

    await build("/pkg/root");

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toEqual({
      cwd: "/pkg/root",
      entry: ["src/**/*.ts", "!src/**/*.d.ts", "!src/**/*.test.ts"],
      outDir: "dist",
      format: ["esm"],
      fixedExtension: false,
      deps: { neverBundle: ["bun"] },
      clean: false,
      hash: undefined,
      dts: {
        dtsOnly: true,
        tsgo: {
          moduleUrl: "file:///mock/ts-native/index.js",
        },
      },
    });

    await build("/pkg/other", "types", { hash: true });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls[1]?.[0]).toMatchObject({
      cwd: "/pkg/other",
      outDir: "types",
      hash: true,
    });

    spy.mockRestore();
    urlSpy.mockRestore();
  });
});
