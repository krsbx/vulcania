import { afterEach, describe, expect, it, spyOn } from "bun:test";
import * as nodeModule from "node:module";
import { getTscBinary, getTsNativeModuleUrl } from "./typescript.ts";

describe("build/typescript", () => {
  afterEach(() => {
    spyOn(nodeModule, "createRequire").mockRestore();
  });

  it("resolves and caches tsc binary path and native module url", () => {
    const tsc1 = getTscBinary();
    const tsc2 = getTscBinary();
    expect(tsc1).toBe(tsc2);
    expect(tsc1.length).toBeGreaterThan(0);

    const url1 = getTsNativeModuleUrl();
    const url2 = getTsNativeModuleUrl();
    expect(url1).toBe(url2);
    expect(url1.startsWith("file://")).toBe(true);
  });

  it("falls back to typescript when @typescript/native cannot be resolved", async () => {
    const fakeRequire = Object.assign(
      (id: string): { bin: { tsc: string } } => {
        expect(id).toBe("/fallback/typescript/package.json");
        return { bin: { tsc: "bin/tsc" } };
      },
      {
        resolve: (id: string): string => {
          if (id.startsWith("@typescript/native")) {
            throw new Error("not found");
          }
          if (id === "typescript/package.json") {
            return "/fallback/typescript/package.json";
          }
          return "/fallback/typescript/lib/typescript.js";
        },
      }
    );

    const spy = spyOn(nodeModule, "createRequire").mockReturnValue(
      fakeRequire as unknown as ReturnType<typeof nodeModule.createRequire>
    );

    const specifier = "./typescript.ts?fallback=1";
    const fresh = (await import(specifier)) as typeof import("./typescript.ts");

    expect(fresh.getTscBinary()).toBe("/fallback/typescript/bin/tsc");
    expect(fresh.getTsNativeModuleUrl()).toBe(
      "file:///fallback/typescript/lib/typescript.js"
    );

    spy.mockRestore();
  });
});
