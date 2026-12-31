import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import * as fsPromises from "node:fs/promises";
import { resolve } from "node:path";
import * as cjs from "./cjs.ts";
import * as esm from "./esm.ts";
import { build } from "./index.ts";
import * as typesBundled from "./types-bundled.ts";
import * as types from "./types.ts";

describe("build/index", () => {
  let rmSpy: ReturnType<typeof spyOn<typeof fsPromises, "rm">>;
  let cjsSpy: ReturnType<typeof spyOn<typeof cjs, "build">>;
  let esmSpy: ReturnType<typeof spyOn<typeof esm, "build">>;
  let typesSpy: ReturnType<typeof spyOn<typeof types, "build">>;
  let bundledTypesSpy: ReturnType<typeof spyOn<typeof typesBundled, "build">>;
  let exitSpy: ReturnType<typeof spyOn<typeof process, "exit">>;

  beforeEach(() => {
    rmSpy = spyOn(fsPromises, "rm").mockResolvedValue(undefined);
    cjsSpy = spyOn(cjs, "build").mockResolvedValue(undefined);
    esmSpy = spyOn(esm, "build").mockResolvedValue(undefined);
    typesSpy = spyOn(types, "build").mockResolvedValue(undefined);
    bundledTypesSpy = spyOn(typesBundled, "build").mockResolvedValue(undefined);
    exitSpy = spyOn(process, "exit").mockImplementation((() => undefined) as never);
  });

  afterEach(() => {
    rmSpy.mockRestore();
    cjsSpy.mockRestore();
    esmSpy.mockRestore();
    typesSpy.mockRestore();
    bundledTypesSpy.mockRestore();
    exitSpy.mockRestore();
  });

  it("cleans dist and runs ESM + plain types by default", async () => {
    await build("/repo/pkg");

    expect(rmSpy).toHaveBeenCalledWith(resolve("/repo/pkg", "dist"), {
      recursive: true,
      force: true,
    });
    expect(cjsSpy).not.toHaveBeenCalled();
    expect(esmSpy).toHaveBeenCalledWith("/repo/pkg", {});
    expect(typesSpy).toHaveBeenCalledWith("/repo/pkg");
    expect(bundledTypesSpy).not.toHaveBeenCalled();
    expect(exitSpy).toHaveBeenCalledTimes(1);
  });

  it("supports CJS and bundled types with hash forwarded", async () => {
    await build("/repo/pkg", {
      buildCjs: true,
      buildEsm: false,
      buildTypes: true,
      bundleTypes: true,
      hash: false,
    });

    expect(cjsSpy).toHaveBeenCalledWith("/repo/pkg", { hash: false });
    expect(esmSpy).not.toHaveBeenCalled();
    expect(typesSpy).not.toHaveBeenCalled();
    expect(bundledTypesSpy).toHaveBeenCalledWith("/repo/pkg", undefined, {
      hash: false,
    });
    expect(exitSpy).toHaveBeenCalledTimes(1);
  });

  it("skips types when buildTypes is false", async () => {
    await build("/repo/pkg", {
      buildCjs: false,
      buildEsm: false,
      buildTypes: false,
    });

    expect(cjsSpy).not.toHaveBeenCalled();
    expect(esmSpy).not.toHaveBeenCalled();
    expect(typesSpy).not.toHaveBeenCalled();
    expect(bundledTypesSpy).not.toHaveBeenCalled();
    expect(exitSpy).toHaveBeenCalledTimes(1);
  });
});
